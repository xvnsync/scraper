/*
 * Judul : Donghive Anime Scraper
 * Base URL : https://donghive.vip/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper Donghive untuk mencari dan menjelajahi donghua, melihat daftar anime terbaru, ongoing, jadwal rilis, serta mengambil detail informasi donghua. Mendukung ekstraksi judul, sinopsis, thumbnail, genre, status, studio, network, negara, tahun rilis, dan daftar episode. Dilengkapi fitur Stream Finder untuk menelusuri sumber pemutar video dan mengambil link streaming dalam format M3U8, MP4, iframe, maupun embed melalui halaman episode, AJAX, dan endpoint WordPress REST API.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict'

const readline = require('readline')

const SERVICE = {
    creator: 'XvnSynC - t.me/luyatiem',
    source: 'https://donghive.vip',
    baseUrl: 'https://donghive.vip',
    ajaxUrl: 'https://donghive.vip/wp-admin/admin-ajax.php'
}

const SETTINGS = {
    timeout: 60000,
    streamTimeout: 20000,
    maxEpisodes: 100
}

const REQUEST_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36'
}

const STREAM_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    'X-Requested-With': 'XMLHttpRequest',
    Referer: `${SERVICE.baseUrl}/`
}

const AJAX_ACTIONS = [
    'player',
    'get_player',
    'stream',
    'get_stream',
    'video',
    'get_video',
    'episode',
    'load_player'
]

const TERMINAL = {
    dim: s => `\x1b[90m${s}\x1b[0m`,
    white: s => `\x1b[97m${s}\x1b[0m`,
    gray: s => `\x1b[37m${s}\x1b[0m`,
    blue: s => `\x1b[94m${s}\x1b[0m`,
    green: s => `\x1b[92m${s}\x1b[0m`,
    yellow: s => `\x1b[93m${s}\x1b[0m`,
    red: s => `\x1b[91m${s}\x1b[0m`,
    cyan: s => `\x1b[96m${s}\x1b[0m`,
    purple: s => `\x1b[95m${s}\x1b[0m`,
    bold: s => `\x1b[1m${s}\x1b[0m`
}

const LOG_COLORS = {
    INIT: TERMINAL.cyan,
    INPUT: TERMINAL.blue,
    SCRAPE: TERMINAL.yellow,
    PARSE: TERMINAL.purple,
    RESULT: TERMINAL.green,
    ERROR: TERMINAL.red
}

let inlineActive = false

const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout
})

const prompt = message => new Promise(resolve => {
    terminal.question(message, answer => resolve(answer.trim()))
})

const askInput = label => prompt(
    `${TERMINAL.cyan('[ ? ]')} ${TERMINAL.white(label)} ${TERMINAL.dim(':')} `
)

function formatLogLine(category, message, symbol = '◎') {
    const paint = LOG_COLORS[category] || TERMINAL.white
    const tag = category.padEnd(7, ' ')
    const icon = symbol === '✓'
        ? TERMINAL.green(symbol)
        : symbol === '✗'
            ? TERMINAL.red(symbol)
            : TERMINAL.yellow(symbol)

    return ` ${TERMINAL.dim('│')} ${paint(tag)} ${icon} ${TERMINAL.gray(message)}`
}

function writeLog(category, message, symbol = '◎') {
    if (inlineActive && process.stdout.isTTY) {
        process.stdout.write('\r\x1b[2K')
        inlineActive = false
    }
    console.log(formatLogLine(category, message, symbol))
}

function updateInline(category, message, symbol = '◎') {
    if (!process.stdout.isTTY) return
    inlineActive = true
    process.stdout.write(`\r\x1b[2K${formatLogLine(category, message, symbol)}`)
}

function endInline(category, message, symbol = '✓') {
    if (inlineActive && process.stdout.isTTY) {
        process.stdout.write('\r\x1b[2K')
        inlineActive = false
    }
    console.log(formatLogLine(category, message, symbol))
}

function showHeader(title, width = 62) {
    const border = '─'.repeat(width - 2)
    const spaces = Math.max(0, width - title.length - 2)
    const left = Math.floor(spaces / 2)
    const right = spaces - left

    console.log('')
    console.log(TERMINAL.dim(`┌${border}┐`))
    console.log(
        TERMINAL.dim('│') +
        ' '.repeat(left) +
        TERMINAL.bold(TERMINAL.white(title)) +
        ' '.repeat(right) +
        TERMINAL.dim('│')
    )
    console.log(TERMINAL.dim(`└${border}┘`))
    console.log('')
}

function showDivider(label = '', width = 44) {
    if (!label) {
        console.log(TERMINAL.dim('─'.repeat(width)))
        return
    }
    const text = `[ ${label} ]`
    const total = Math.max(4, width - text.length)
    const left = Math.floor(total / 2)
    const right = total - left

    console.log(
        TERMINAL.dim('─'.repeat(left) + '[ ') +
        TERMINAL.white(label) +
        TERMINAL.dim(' ]' + '─'.repeat(right))
    )
}

function uniq(list) {
    return [...new Set(list.filter(Boolean))]
}

function clean(value) {
    return String(value || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&#039;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, ' ')
        .trim()
}

function parsePage(rawPage) {
    const num = Number.parseInt(rawPage, 10)
    return Number.isFinite(num) && num > 0 ? num : 1
}

async function fetchPage(url) {
    const response = await fetch(url, {
        headers: REQUEST_HEADERS,
        signal: AbortSignal.timeout(SETTINGS.timeout)
    })

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
    }

    return response.text()
}

async function getStreamPage(url, extraHeaders = {}) {
    const response = await fetch(url, {
        headers: {
            ...STREAM_HEADERS,
            ...extraHeaders
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(SETTINGS.streamTimeout)
    })

    const data = await response.text()

    return {
        status: response.status,
        data
    }
}

async function postAjax(url, data, extraHeaders = {}) {
    const body = new URLSearchParams(data).toString()
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            ...STREAM_HEADERS,
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            ...extraHeaders
        },
        body,
        redirect: 'follow',
        signal: AbortSignal.timeout(SETTINGS.streamTimeout)
    })

    const text = await response.text()

    return {
        status: response.status,
        data: text
    }
}

function extractDataIds(html) {
    const ids = []
    for (const match of html.matchAll(/\bdata-id\s*=\s*(?:"(\d+)"|'(\d+)')/gi)) {
        ids.push(match[1] || match[2])
    }
    return ids
}

function extractIframes(html) {
    const iframes = []
    for (const match of html.matchAll(/<iframe\b([^>]*)>/gi)) {
        const attrs = match[1]
        const srcMatch = attrs.match(/(?:^|\s)src\s*=\s*(?:"([^"]+)"|'([^']+)')/i)
        const dataSrcMatch = attrs.match(/(?:^|\s)data-src\s*=\s*(?:"([^"]+)"|'([^']+)')/i)
        const raw = (srcMatch && (srcMatch[1] || srcMatch[2]))
            || (dataSrcMatch && (dataSrcMatch[1] || dataSrcMatch[2]))
        if (raw) {
            iframes.push(raw.replace(/&amp;/g, '&').trim())
        }
    }
    return uniq(iframes)
}

function extractMedia(text) {
    const source = String(text || '')
    const m3u8 = uniq(source.match(/https?:\/\/[^"'\s<>]+\.(?:m3u8|mp4)[^"'\s<>]*/gi) || [])
    const embeds = uniq(source.match(/https?:\/\/[^"'\s<>]+(?:embed|player|stream|server)[^"'\s<>]*/gi) || [])
    const iframes = extractIframes(source)
    return {
        m3u8,
        iframes,
        embeds
    }
}

function parseList(html) {
    const items = []
    const seen = new Set()

    for (const match of html.matchAll(/<div class="bsx">([\s\S]*?)<\/div>\s*<\/div>/g)) {
        const block = match[1]
        const link = (block.match(/href="(https:\/\/donghive\.vip\/[^"]+)"/) || [])[1]
        if (!link || seen.has(link)) continue
        seen.add(link)

        items.push({
            title: clean((block.match(/title="([^"]+)"/) || [])[1] || (block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1]),
            episode: clean((block.match(/class="epx"[^>]*>([\s\S]*?)<\/span>/) || [])[1]),
            type: clean((block.match(/class="typez[^"]*"[^>]*>([\s\S]*?)<\/span>/) || [])[1]),
            rating: clean((block.match(/class="numscore"[^>]*>([\s\S]*?)<\/div>/) || [])[1]),
            thumbnail: (block.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null,
            url: link
        })
    }

    return items
}

async function home(page = 1) {
    const html = await fetchPage(page > 1 ? `${SERVICE.baseUrl}/page/${page}/` : `${SERVICE.baseUrl}/`)
    const items = parseList(html)

    if (!items.length) {
        throw new Error('Data home tidak ditemukan')
    }

    return {
        page,
        total: items.length,
        items
    }
}

async function search(query) {
    if (!query) {
        throw new Error('Query wajib diisi')
    }

    const html = await fetchPage(`${SERVICE.baseUrl}/?s=${encodeURIComponent(query)}`)
    const items = parseList(html)

    if (!items.length) {
        throw new Error('Hasil tidak ditemukan')
    }

    return {
        query,
        total: items.length,
        items
    }
}

async function detail(url) {
    if (!url || !url.includes('donghive.vip')) {
        throw new Error('URL Donghive wajib diisi')
    }

    const html = await fetchPage(url)
    const episodes = []

    for (const match of html.matchAll(/href="(https:\/\/donghive\.vip\/[^"]*episode[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
        episodes.push({
            title: clean(match[2]),
            url: match[1]
        })
    }

    return {
        title: clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]),
        synopsis: clean((html.match(/class="entry-content[^"]*"[^>]*>([\s\S]*?)<\/div>/) || [])[1]),
        thumbnail: (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || null,
        genres: [...new Set([...html.matchAll(/href="https:\/\/donghive\.vip\/genres\/[^"]+"[^>]*>([\s\S]*?)<\/a>/g)].map(match => clean(match[1])))],
        status: clean((html.match(/Status:\s*<\/b>\s*([^<]+)/) || [])[1]),
        studio: clean((html.match(/Studio:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
        network: clean((html.match(/Network:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
        type: clean((html.match(/Type:\s*<\/b>\s*([^<]+)/) || [])[1]),
        totalEpisodes: clean((html.match(/Episodes:\s*<\/b>\s*([^<]+)/) || [])[1]),
        released: clean((html.match(/Released:\s*<\/b>\s*([^<]+)/) || [])[1]),
        country: clean((html.match(/Country:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
        updatedOn: clean((html.match(/Updated on:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
        episodes: episodes.slice(0, SETTINGS.maxEpisodes),
        url
    }
}

async function schedule() {
    const html = await fetchPage(`${SERVICE.baseUrl}/schedule/`)
    const items = parseList(html)

    return {
        total: items.length,
        items
    }
}

async function genres() {
    const html = await fetchPage(`${SERVICE.baseUrl}/`)
    const list = [
        ...new Map(
            [...html.matchAll(/href="(https:\/\/donghive\.vip\/genres\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
                .map(match => [match[1], { name: clean(match[2]), url: match[1] }])
        ).values()
    ]

    return {
        total: list.length,
        genres: list
    }
}

async function ongoing(page = 1) {
    const html = await fetchPage(`${SERVICE.baseUrl}/ongoing/${page > 1 ? `page/${page}/` : ''}`)
    const items = parseList(html)

    return {
        page,
        total: items.length,
        items
    }
}

async function stream(epUrl) {
    if (!epUrl || !epUrl.includes('donghive.vip')) {
        throw new Error('URL episode Donghive wajib diisi')
    }

    let parsedUrl
    try {
        parsedUrl = new URL(epUrl)
    } catch {
        throw new Error('URL episode tidak valid')
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('URL episode harus menggunakan http atau https')
    }

    writeLog('SCRAPE', 'Mengambil halaman episode ...')
    const res = await getStreamPage(epUrl)
    const html = res.data || ''

    const dataIds = extractDataIds(html)
    const title = clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]) || null
    const staticMedia = extractMedia(html)

    const playerId = dataIds.length ? dataIds[0] : null
    let ajaxStream = null
    let ajaxUsed = null

    if (playerId) {
        for (let i = 0; i < AJAX_ACTIONS.length; i++) {
            const action = AJAX_ACTIONS[i]
            updateInline('SCRAPE', `Cek AJAX ${action} (${i + 1}/${AJAX_ACTIONS.length}) ...`)

            try {
                const ajaxRes = await postAjax(
                    SERVICE.ajaxUrl,
                    { action, id: playerId, post_id: playerId },
                    { Referer: epUrl }
                )
                const body = ajaxRes.data || ''

                if (
                    ajaxRes.status === 200 &&
                    body &&
                    body.length > 20 &&
                    !/^0$|^-1$|error/i.test(body.trim())
                ) {
                    const extracted = extractMedia(body)
                    if (extracted.m3u8.length || extracted.iframes.length || extracted.embeds.length) {
                        ajaxStream = {
                            action,
                            statusCode: ajaxRes.status,
                            m3u8: extracted.m3u8,
                            iframes: extracted.iframes,
                            embeds: extracted.embeds,
                            preview: body.slice(0, 800)
                        }
                        ajaxUsed = action
                        break
                    }
                }
            } catch {}
        }
    }

    let wpJsonContent = null
    const slug = (parsedUrl.pathname.match(/\/([^/]+)\/?$/) || [])[1]

    if (slug) {
        updateInline('SCRAPE', 'Cek endpoint wp-json ...')
        try {
            const wpRes = await getStreamPage(
                `${SERVICE.baseUrl}/wp-json/wp/v2/posts?slug=${encodeURIComponent(slug)}`,
                { Accept: 'application/json' }
            )
            if (wpRes.status === 200) {
                const parsed = JSON.parse(wpRes.data)
                if (Array.isArray(parsed) && parsed.length) {
                    const post = parsed[0]
                    const rendered = (post.content && post.content.rendered) || ''
                    wpJsonContent = {
                        id: post.id,
                        title: (post.title && post.title.rendered) || null,
                        iframes: extractIframes(rendered),
                        m3u8: uniq(rendered.match(/https?:\/\/[^"'\s<>]+\.(?:m3u8|mp4)[^"'\s<>]*/gi) || []),
                        preview: rendered.slice(0, 800)
                    }
                }
            }
        } catch {}
    }

    const streamM3u8 = ajaxStream && ajaxStream.m3u8.length
        ? ajaxStream.m3u8
        : staticMedia.m3u8.length
            ? staticMedia.m3u8
            : (wpJsonContent && wpJsonContent.m3u8) || []

    const streamIframes = ajaxStream && ajaxStream.iframes.length
        ? ajaxStream.iframes
        : staticMedia.iframes.length
            ? staticMedia.iframes
            : (wpJsonContent && wpJsonContent.iframes) || []

    const streamEmbeds = ajaxStream && ajaxStream.embeds.length
        ? ajaxStream.embeds
        : staticMedia.embeds

    const totalFound = streamM3u8.length + streamIframes.length + streamEmbeds.length
    endInline(
        'PARSE',
        `${streamM3u8.length} m3u8/mp4, ${streamIframes.length} iframe, ${streamEmbeds.length} embed ditemukan`,
        totalFound ? '✓' : '✗'
    )

    return {
        url: epUrl,
        statusCode: res.status,
        title,
        playerIds: uniq(dataIds),
        iframesStatic: staticMedia.iframes,
        m3u8Static: staticMedia.m3u8,
        embedsStatic: staticMedia.embeds,
        ajaxStream,
        wpJsonContent,
        stream: {
            ajaxAction: ajaxUsed,
            playerId,
            m3u8: streamM3u8,
            iframes: streamIframes,
            embeds: streamEmbeds
        }
    }
}

const ACTIONS = {
    '1': {
        name: 'Home',
        run: async () => {
            const rawPage = await askInput('Halaman (default: 1)')
            const page = parsePage(rawPage)

            console.log('')
            writeLog('INPUT', 'Mode: Home')
            writeLog('INPUT', `Page: ${page}`)
            console.log('')

            writeLog('SCRAPE', 'Mengambil daftar home Donghive ...')
            const res = await home(page)
            writeLog('PARSE', `${res.total} item berhasil ditemukan`, '✓')
            return res
        }
    },
    '2': {
        name: 'Search',
        run: async () => {
            const query = await askInput('Kata kunci pencarian')

            console.log('')
            writeLog('INPUT', 'Mode: Search')
            writeLog('INPUT', `Query: ${query || '-'}`)
            console.log('')

            if (!query) {
                throw new Error('Query wajib diisi')
            }

            writeLog('SCRAPE', 'Mencari di Donghive ...')
            const res = await search(query)
            writeLog('PARSE', `${res.total} hasil berhasil ditemukan`, '✓')
            return res
        }
    },
    '3': {
        name: 'Detail',
        run: async () => {
            const url = await askInput('URL detail Donghive')

            console.log('')
            writeLog('INPUT', 'Mode: Detail')
            writeLog('INPUT', `URL: ${url || '-'}`)
            console.log('')

            if (!url) {
                throw new Error('URL Donghive wajib diisi')
            }

            writeLog('SCRAPE', 'Mengambil detail donghua ...')
            const res = await detail(url)
            writeLog('PARSE', `Detail berhasil dimuat (${res.title || url})`, '✓')
            return res
        }
    },
    '4': {
        name: 'Schedule',
        run: async () => {
            console.log('')
            writeLog('INPUT', 'Mode: Schedule')
            console.log('')

            writeLog('SCRAPE', 'Mengambil jadwal rilis ...')
            const res = await schedule()
            writeLog('PARSE', `${res.total} item jadwal ditemukan`, res.total ? '✓' : '✗')
            return res
        }
    },
    '5': {
        name: 'Genres',
        run: async () => {
            console.log('')
            writeLog('INPUT', 'Mode: Genres')
            console.log('')

            writeLog('SCRAPE', 'Mengambil daftar genre ...')
            const res = await genres()
            writeLog('PARSE', `${res.total} genre ditemukan`, res.total ? '✓' : '✗')
            return res
        }
    },
    '6': {
        name: 'Ongoing',
        run: async () => {
            const rawPage = await askInput('Halaman (default: 1)')
            const page = parsePage(rawPage)

            console.log('')
            writeLog('INPUT', 'Mode: Ongoing')
            writeLog('INPUT', `Page: ${page}`)
            console.log('')

            writeLog('SCRAPE', 'Mengambil daftar ongoing ...')
            const res = await ongoing(page)
            writeLog('PARSE', `${res.total} item ongoing ditemukan`, res.total ? '✓' : '✗')
            return res
        }
    },
    '7': {
        name: 'Stream',
        run: async () => {
            const url = await askInput('URL episode Donghive')

            console.log('')
            writeLog('INPUT', 'Mode: Stream')
            writeLog('INPUT', `URL: ${url || '-'}`)
            console.log('')

            if (!url) {
                throw new Error('URL episode Donghive wajib diisi')
            }

            return stream(url)
        }
    }
}

function showMenu() {
    const keys = Object.keys(ACTIONS)
    const half = Math.ceil(keys.length / 2)

    for (let i = 0; i < half; i++) {
        const leftKey = keys[i]
        const rightKey = keys[i + half]

        const leftCol = ` ${TERMINAL.dim('[')}${TERMINAL.cyan(leftKey.padStart(2, '0'))}${TERMINAL.dim(']')} ${TERMINAL.white(ACTIONS[leftKey].name.padEnd(16, ' '))}`
        const rightCol = rightKey
            ? ` ${TERMINAL.dim('[')}${TERMINAL.cyan(rightKey.padStart(2, '0'))}${TERMINAL.dim(']')} ${TERMINAL.white(ACTIONS[rightKey].name)}`
            : ''

        console.log(`${leftCol}${rightCol}`)
    }
}

(async () => {
    try {
        showHeader('DONGHIVE SCRAPE')
        writeLog('INIT', 'Donghive Scraper initialized', '✓')
        console.log('')

        showDivider('MENU FITUR')
        console.log('')
        showMenu()
        console.log('')
        showDivider()
        console.log('')

        const rawSelected = await askInput('Select Menu')
        const selected = rawSelected.replace(/^0+(?=\d)/, '')
        const action = ACTIONS[selected]

        if (!action) {
            console.log('')
            writeLog('ERROR', 'Pilihan fitur tidak tersedia', '✗')
            console.log('')
            return
        }

        const startedAt = Date.now()
        const result = await action.run()
        const elapsed = Date.now() - startedAt

        console.log('')
        writeLog('RESULT', `Scraping selesai (${elapsed} ms)`, '✓')

        const responseJson = {
            creator: SERVICE.creator,
            status: true,
            source: SERVICE.source,
            data: result
        }

        console.log('')
        console.log(TERMINAL.dim('[ ') + TERMINAL.white('RESPONSE JSON') + TERMINAL.dim(' ]'))
        console.log(JSON.stringify(responseJson, null, 4))
        console.log('')
    } catch (error) {
        console.log('')
        writeLog('ERROR', error.message || 'Terjadi kesalahan', '✗')
        console.log('')
        console.log(TERMINAL.dim('[ ') + TERMINAL.white('RESPONSE JSON') + TERMINAL.dim(' ]'))
        console.log(JSON.stringify({
            creator: SERVICE.creator,
            status: false,
            message: error.message || 'Terjadi kesalahan'
        }, null, 4))
        console.log('')
    } finally {
        terminal.close()
    }
})()

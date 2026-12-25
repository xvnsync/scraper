/*
 * Judul: Play Store
 * Base URL: https://play.google.com/store
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Cari aplikasi dan ambil detail aplikasi dari Google Play Store.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict'

const readline = require('readline')

const SERVICE = {
    creator: 'XvnSynC - t.me/luyatiem',
    source: 'https://play.google.com/store',
    origin: 'https://play.google.com',
    baseUrl: 'https://play.google.com/store'
}

const SETTINGS = {
    timeout: 60000,
    defaultLimit: 5
}

const REQUEST_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36'
}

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

function cleanText(html) {
    return html
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/[^\S\n]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
}

function metaContent(html, property) {
    const match = html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)="${property}"[^>]+content="([^"]*)"`))
        || html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name|itemprop)="${property}"`))
    return match ? cleanText(match[1]) : null
}

async function fetchPage(url) {
    const response = await fetch(url, {
        headers: REQUEST_HEADERS,
        signal: AbortSignal.timeout(SETTINGS.timeout)
    })

    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`)
    }

    return response.text()
}

async function detail(packageId) {
    if (!packageId) {
        throw new Error('Package ID wajib diisi')
    }

    const html = await fetchPage(
        `${SERVICE.baseUrl}/apps/details?id=${encodeURIComponent(packageId)}&hl=id`
    )

    const title = metaContent(html, 'og:title')
    const shortDescription = metaContent(html, 'og:description')
    const image = metaContent(html, 'og:image')
    const descriptionHtml = (html.match(/<div class="bARER" data-g-id="description"[^>]*>([\s\S]*?)<\/div><div class="za5NB">/) || [])[1] || ''
    const description = cleanText(descriptionHtml) || shortDescription
    const developerMatch = html.match(/class="Vbfug[^"]*"><a href="([^"]+)"><span>([^<]+)<\/span>/)
    const developer = developerMatch ? cleanText(developerMatch[2]) : null
    const developerUrl = developerMatch ? `${SERVICE.origin}${developerMatch[1].replace(/&amp;/g, '&')}` : null
    const rating = (html.match(/aria-label="Diberi rating ([\d,]+) bintang/) || html.match(/aria-label="Rated ([\d.]+) stars/) || [])[1] || null
    const reviews = (html.match(/class="g1rdde">([\d.,]+\s*(?:jt|rb|K|M|B)?\s*(?:ulasan|reviews))<\/div>/) || [])[1] || null
    const downloads = (html.match(/class="ClM7O">([^<]+)<\/div><div class="g1rdde">(?:Download|Downloads)/) || [])[1] || null
    const contentRating = (html.match(/itemprop="contentRating"><span>([^<]+)<\/span>/) || [])[1] || null
    const categoryMatch = html.match(/itemprop="genre">[\s\S]*?aria-hidden="true">([^<]+)<\/span><a[^>]+href="\/store\/apps\/category\/([A-Z_]+)"/)
    const category = categoryMatch ? categoryMatch[2] : null
    const categoryName = categoryMatch ? cleanText(categoryMatch[1]) : null
    const screenshots = [...html.matchAll(/data-screenshot-index="\d+"[\s\S]*?<img src="(https:\/\/play-lh\.googleusercontent\.com\/[^"]+)"/g)]
        .map(match => match[1])
        .filter((value, index, array) => array.indexOf(value) === index)
    const priceValue = metaContent(html, 'price')
    const price = priceValue === '0' ? 'Gratis' : priceValue
    const updated = (html.match(/class="lXlx5">(?:Diupdate pada|Updated on)<\/div><div class="xg1aie">([^<]+)<\/div>/) || [])[1] || null
    const inAppPurchases = /Pembelian dalam aplikasi|In-app purchases/.test(html)
    const containsAds = /Berisi iklan|Contains ads/.test(html)

    return {
        packageId,
        title: title
            ? title
                .replace(/ - Aplikasi di Google Play$/, '')
                .replace(/ - Apps on Google Play$/, '')
            : null,
        developer,
        developerUrl,
        rating,
        reviews,
        downloads,
        contentRating,
        category,
        categoryName,
        price,
        inAppPurchases,
        containsAds,
        updated,
        shortDescription,
        description,
        image,
        screenshots,
        url: `${SERVICE.baseUrl}/apps/details?id=${packageId}`
    }
}

async function search(query, limit = SETTINGS.defaultLimit) {
    if (!query) {
        throw new Error('Query wajib diisi')
    }

    writeLog('SCRAPE', 'Mencari aplikasi di Google Play Store ...')

    const html = await fetchPage(
        `${SERVICE.baseUrl}/search?q=${encodeURIComponent(query)}&c=apps&hl=id`
    )

    const ids = [...html.matchAll(/\/store\/apps\/details\?id=([a-zA-Z0-9_.]+)/g)]
        .map(match => match[1])
        .filter((value, index, array) => array.indexOf(value) === index)
        .slice(0, limit)

    if (!ids.length) {
        writeLog('PARSE', 'Tidak ada aplikasi ditemukan', '✗')
        return {
            query,
            results: []
        }
    }

    const results = []

    for (let i = 0; i < ids.length; i++) {
        const id = ids[i]
        updateInline('SCRAPE', `Mengambil detail (${i + 1}/${ids.length}): ${id}`)

        try {
            const item = await detail(id)
            results.push(item)
        } catch {}
    }

    endInline('PARSE', `${results.length} aplikasi berhasil dimuat`, '✓')

    return {
        query,
        results
    }
}

const ACTIONS = {
    '1': {
        name: 'Search',
        run: async () => {
            const query = await askInput('Kata kunci pencarian')
            const rawLimit = await askInput(`Limit (default: ${SETTINGS.defaultLimit})`)
            const parsedLimit = Number.parseInt(rawLimit, 10)
            const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
                ? parsedLimit
                : SETTINGS.defaultLimit

            console.log('')
            writeLog('INPUT', 'Mode: Search')
            writeLog('INPUT', `Query: ${query || '-'}`)
            writeLog('INPUT', `Limit: ${limit}`)
            console.log('')

            if (!query) {
                throw new Error('Query wajib diisi')
            }

            return search(query, limit)
        }
    },
    '2': {
        name: 'Detail',
        run: async () => {
            const packageId = await askInput('Package ID (contoh: com.whatsapp)')

            console.log('')
            writeLog('INPUT', 'Mode: Detail')
            writeLog('INPUT', `Package ID: ${packageId || '-'}`)
            console.log('')

            if (!packageId) {
                throw new Error('Package ID wajib diisi')
            }

            writeLog('SCRAPE', 'Mengambil detail aplikasi ...')
            const res = await detail(packageId)
            writeLog('PARSE', `Detail berhasil dimuat (${res.title || packageId})`, '✓')
            return res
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
        showHeader('PLAY STORE SCRAPER')
        writeLog('INIT', 'Play Store Scraper initialized', '✓')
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

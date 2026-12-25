/*
 * Judul : Alight Motion Preset Finder
 * Base URL : https://www.tiktok.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper TikTok untuk mencari link preset Alight Motion yang dibagikan melalui komentar dan balasan komentar video. Mendukung pemindaian seluruh halaman komentar, ekstraksi link Alight Motion dari teks komentar, serta pengambilan informasi seperti username, nickname, jumlah likes, waktu komentar, dan link lainnya. Dilengkapi sistem pagination untuk menampilkan hasil secara bertahap, 10 link per halaman.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict'

const readline = require('readline')

const SERVICE = {
    creator: 'XvnSynC - t.me/luyatiem',
    source: 'https://www.tiktok.com/',
    baseUrl: 'https://www.tiktok.com'
}

const SETTINGS = {
    timeout: 60000,
    commentPageSize: 50,
    replyPageSize: 20,
    pageLimit: 10
}

const REQUEST_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    Referer: 'https://www.tiktok.com/'
}

const ALIGHT_REGEX = /https?:\/\/(?:www\.)?(?:alightcreative\.com\/am\/share\/[^\s'")>]+|alight\.link\/[^\s'")>]+)/gi
const URL_REGEX = /https?:\/\/[^\s'")>]+/gi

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

async function resolveVideoId(url) {
    let parsedUrl

    try {
        parsedUrl = new URL(url)
    } catch {
        throw new Error('URL TikTok tidak valid')
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('URL TikTok harus menggunakan http atau https')
    }

    const response = await fetch(url, {
        headers: REQUEST_HEADERS,
        redirect: 'follow',
        signal: AbortSignal.timeout(SETTINGS.timeout)
    })

    if (response.body) {
        response.body.cancel().catch(() => {})
    }

    const match = response.url.match(/\/(?:video|photo)\/(\d+)/) || url.match(/(\d{15,22})/)

    if (!match) {
        throw new Error('Gagal mendeteksi ID video dari URL')
    }

    return match[1]
}

async function fetchJson(url) {
    const response = await fetch(url, {
        headers: REQUEST_HEADERS,
        signal: AbortSignal.timeout(SETTINGS.timeout)
    })

    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`)
    }

    return response.json()
}

function collect(text, type, author, nickname, likes, time, found, results) {
    const matches = text.match(ALIGHT_REGEX) || []
    const otherLinks = (text.match(URL_REGEX) || []).filter(item => !matches.includes(item))

    for (const link of matches) {
        if (found.has(link)) continue
        found.add(link)
        results.push({
            link,
            type,
            author,
            nickname,
            likes,
            time,
            otherLinks
        })
    }
}

async function scanAllComments(url) {
    if (!url) {
        throw new Error('URL TikTok wajib diisi')
    }

    writeLog('SCRAPE', 'Mendeteksi ID video TikTok ...')
    const videoId = await resolveVideoId(url)
    writeLog('PARSE', `Video ID ditemukan (${videoId})`, '✓')

    const found = new Set()
    const results = []
    let cursor = 0
    let hasMore = true
    let mainScanned = 0
    let repliesScanned = 0

    while (hasMore) {
        const json = await fetchJson(
            `${SERVICE.baseUrl}/api/comment/list/?aid=1988&app_language=en&app_name=tiktok_web&aweme_id=${videoId}&count=${SETTINGS.commentPageSize}&cursor=${cursor}`
        )
        const comments = json.comments || []

        if (!comments.length) break

        for (const comment of comments) {
            mainScanned++
            collect(
                comment.text || '',
                'Komentar Utama',
                comment.user?.unique_id || 'unknown',
                comment.user?.nickname || '',
                comment.digg_count || 0,
                comment.create_time,
                found,
                results
            )

            updateInline(
                'SCRAPE',
                `Scan komentar: ${mainScanned} | balasan: ${repliesScanned} | preset: ${results.length}`
            )

            if (comment.reply_comment_total > 0) {
                let replyCursor = 0
                let replyMore = true

                while (replyMore) {
                    const replyJson = await fetchJson(
                        `${SERVICE.baseUrl}/api/comment/list/reply/?aid=1988&app_language=en&app_name=tiktok_web&item_id=${videoId}&comment_id=${comment.cid}&count=${SETTINGS.replyPageSize}&cursor=${replyCursor}`
                    )
                    const replies = replyJson.comments || []

                    if (!replies.length) break

                    for (const reply of replies) {
                        repliesScanned++
                        collect(
                            reply.text || '',
                            `Balasan ke @${comment.user?.unique_id || 'user'}`,
                            reply.user?.unique_id || 'unknown',
                            reply.user?.nickname || '',
                            reply.digg_count || 0,
                            reply.create_time,
                            found,
                            results
                        )
                    }

                    updateInline(
                        'SCRAPE',
                        `Scan komentar: ${mainScanned} | balasan: ${repliesScanned} | preset: ${results.length}`
                    )

                    replyMore = Boolean(replyJson.has_more)
                    const nextReplyCursor = replyJson.cursor ?? replyCursor + replies.length
                    if (nextReplyCursor === replyCursor) break
                    replyCursor = nextReplyCursor
                }
            }
        }

        hasMore = Boolean(json.has_more)
        const nextCursor = json.cursor ?? cursor + comments.length
        if (nextCursor === cursor) break
        cursor = nextCursor
    }

    endInline(
        'PARSE',
        `${mainScanned} komentar & ${repliesScanned} balasan discan (${results.length} link ditemukan)`,
        '✓'
    )

    return {
        videoId,
        url,
        stats: {
            mainCommentsScanned: mainScanned,
            repliesScanned,
            foundCount: results.length
        },
        allResults: results
    }
}

function buildPage(scanData, offset) {
    const start = offset * SETTINGS.pageLimit
    const end = start + SETTINGS.pageLimit

    return {
        videoId: scanData.videoId,
        url: scanData.url,
        stats: scanData.stats,
        totalLinks: scanData.allResults.length,
        offset,
        limit: SETTINGS.pageLimit,
        hasNext: end < scanData.allResults.length,
        results: scanData.allResults.slice(start, end)
    }
}

(async () => {
    try {
        showHeader('AM FINDER')
        writeLog('INIT', 'AM Finder initialized', '✓')
        console.log('')

        showDivider('INPUT PARAMETER')
        console.log('')

        const url = await askInput('Masukan URL TikTok')

        console.log('')
        showDivider()
        console.log('')

        writeLog('INPUT', `URL: ${url || '-'}`)
        writeLog('INPUT', `Limit per halaman: ${SETTINGS.pageLimit}`)
        console.log('')

        const startedAt = Date.now()
        const scanData = await scanAllComments(url)
        const elapsed = Date.now() - startedAt

        console.log('')
        writeLog('RESULT', `Scan selesai (${elapsed} ms)`, '✓')

        let offset = 0

        while (true) {
            const pageData = buildPage(scanData, offset)
            const responseJson = {
                creator: SERVICE.creator,
                status: true,
                source: SERVICE.source,
                data: pageData
            }

            if (offset > 0) {
                console.log('')
                writeLog('INPUT', `Menampilkan halaman ${offset + 1} (offset: ${offset})`)
            }

            console.log('')
            console.log(TERMINAL.dim('[ ') + TERMINAL.white('RESPONSE JSON') + TERMINAL.dim(' ]'))
            console.log(JSON.stringify(responseJson, null, 4))
            console.log('')

            if (!pageData.hasNext) break

            showDivider()
            console.log('')

            const next = await askInput('Lihat 10 link berikutnya? (y/n)')
            if (next.toLowerCase() !== 'y') break

            offset++
        }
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

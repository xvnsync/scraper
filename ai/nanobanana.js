/*
 * Judul : Nano Banana AI Image Editor
 * Base URL : https://unwatermark.ai/nano-banana-editor/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper Nano Banana AI Editor untuk mengedit gambar berdasarkan prompt teks. Dilengkapi sistem auto rotate proxy otomatis, bypass limit per IP.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict'

const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')
const readline = require('readline')
const { ProxyAgent, fetch: uFetch } = require('undici')

const SERVICE = {
    creator: 'XvnSynC - t.me/luyatiem',
    source: 'https://unwatermark.ai/nano-banana-editor/',
    baseUrl: 'https://api.unwatermark.ai/api/web/v1/photo-editor-nano-banana',
    productCode: '067003',
    proxyApiUrl: 'https://api.ikyyxd.my.id/v2l/proxy-free/ikyy-xsample'
}

const SETTINGS = {
    proxyApiTimeout: 20000,
    probeTimeout: 6000,
    scanBatchSize: 5,
    maxProxyRetries: 5,
    downloadTimeout: 60000,
    createTimeout: 180000,
    pollTimeout: 60000,
    pollInterval: 5000,
    maxAttempts: 60
}

const REQUEST_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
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
    PROXY: TERMINAL.cyan,
    SCRAPE: TERMINAL.yellow,
    PARSE: TERMINAL.purple,
    RESULT: TERMINAL.green,
    ERROR: TERMINAL.red
}

const proxyState = {
    pool: [],
    usedEndpoints: new Set(),
    usedKeys: new Set(),
    badKeys: new Set(),
    deadEndpoints: new Set(),
    lastEndpoint: null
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

function headers() {
    return {
        'Product-Code': SERVICE.productCode,
        'Product-Serial': crypto.randomUUID(),
        'User-Agent': REQUEST_HEADERS['User-Agent']
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}

function shuffleArray(list) {
    const arr = list.slice()
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const temp = arr[i]
        arr[i] = arr[j]
        arr[j] = temp
    }
    return arr
}

function parseProxyEntry(raw) {
    const value = String(raw || '').trim()
    if (!value) return null

    const match = value.match(/^([^:/\s]+):(\d{1,5}):([^:\s]+):(.+)$/)
    if (!match) return null

    const host = match[1].trim()
    const port = Number(match[2])
    const user = match[3]
    const pass = match[4]

    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
        return null
    }

    const endpoint = `${host}:${port}`
    const key = `${endpoint}:${user}:${pass}`
    const maskedUser = user.length > 4 ? `${user.slice(0, 4)}***` : '***'

    return {
        host,
        port,
        user,
        pass,
        endpoint,
        key,
        display: `${endpoint} (${maskedUser})`
    }
}

function createProxyAgent(proxy) {
    const token = `Basic ${Buffer.from(`${proxy.user}:${proxy.pass}`).toString('base64')}`
    return new ProxyAgent({
        uri: `http://${proxy.host}:${proxy.port}`,
        token
    })
}

async function fetchProxyPool() {
    updateInline('PROXY', 'Memuat daftar proxy ...')

    const response = await uFetch(SERVICE.proxyApiUrl, {
        headers: REQUEST_HEADERS,
        signal: AbortSignal.timeout(SETTINGS.proxyApiTimeout)
    })

    if (!response.ok) {
        throw new Error(`Gagal mengambil proxy: HTTP ${response.status}`)
    }

    const data = await response.json()
    if (!Array.isArray(data) || !data.length) {
        throw new Error('Daftar proxy kosong atau bukan array JSON')
    }

    const unique = new Map()
    const endpoints = new Set()

    for (const entry of data) {
        const parsed = parseProxyEntry(entry)
        if (parsed && !unique.has(parsed.key)) {
            unique.set(parsed.key, parsed)
            endpoints.add(parsed.endpoint)
        }
    }

    if (!unique.size) {
        throw new Error('Format proxy tidak sesuai (ip:port:user:pass)')
    }

    proxyState.pool = shuffleArray(Array.from(unique.values()))
    endInline('PROXY', `${proxyState.pool.length} proxy (${endpoints.size} IP unik) dimuat`, '✓')
}

function buildScanCandidates(excludeEndpoints = new Set()) {
    let pool = proxyState.pool.filter(
        item => !proxyState.badKeys.has(item.key) && !proxyState.deadEndpoints.has(item.endpoint)
    )

    if (!pool.length) {
        proxyState.deadEndpoints.clear()
        pool = proxyState.pool.filter(item => !proxyState.badKeys.has(item.key))
    }

    if (!pool.length) return []

    let eligible = pool.filter(
        item =>
            !excludeEndpoints.has(item.endpoint) &&
            !proxyState.usedEndpoints.has(item.endpoint) &&
            item.endpoint !== proxyState.lastEndpoint
    )

    if (!eligible.length) {
        proxyState.usedEndpoints.clear()
        eligible = pool.filter(
            item =>
                !excludeEndpoints.has(item.endpoint) &&
                item.endpoint !== proxyState.lastEndpoint
        )
    }

    if (!eligible.length) {
        eligible = pool.filter(item => !excludeEndpoints.has(item.endpoint))
    }

    if (!eligible.length) {
        eligible = pool
    }

    const shuffled = shuffleArray(eligible)
    const freshCreds = shuffled.filter(item => !proxyState.usedKeys.has(item.key))
    const ordered = freshCreds.length
        ? [...freshCreds, ...shuffled.filter(item => proxyState.usedKeys.has(item.key))]
        : shuffled

    const primary = []
    const secondary = []
    const seenEndpoint = new Set()

    for (const item of ordered) {
        if (!seenEndpoint.has(item.endpoint)) {
            seenEndpoint.add(item.endpoint)
            primary.push(item)
        } else {
            secondary.push(item)
        }
    }

    return [...primary, ...secondary]
}

function raceBatch(batch, probeUrl, onAttemptFail) {
    const controllers = []
    const agents = []
    let settled = false

    return new Promise((resolve, reject) => {
        let remaining = batch.length
        if (!remaining) {
            reject(new Error('Batch kosong'))
            return
        }

        const cleanupOthers = winnerIndex => {
            for (let i = 0; i < batch.length; i++) {
                if (i !== winnerIndex) {
                    controllers[i].abort()
                    agents[i].destroy().catch(() => {})
                }
            }
        }

        batch.forEach((proxy, idx) => {
            const controller = new AbortController()
            const agent = createProxyAgent(proxy)
            controllers[idx] = controller
            agents[idx] = agent

            const timer = setTimeout(() => controller.abort(), SETTINGS.probeTimeout)

            uFetch(probeUrl, {
                method: 'HEAD',
                headers: REQUEST_HEADERS,
                dispatcher: agent,
                signal: controller.signal,
                redirect: 'manual'
            })
                .then(res => {
                    clearTimeout(timer)
                    if (res.body) res.body.cancel().catch(() => {})

                    if (settled) {
                        agent.destroy().catch(() => {})
                        return
                    }

                    if (res.status === 407) {
                        const err = new Error('407')
                        err.status = 407
                        throw err
                    }

                    const isCfChallenge = res.status === 403 && Boolean(res.headers.get('cf-mitigated'))
                    const ok = res.status >= 200 && res.status < 500 && res.status !== 408 && res.status !== 429 && !isCfChallenge

                    if (!ok) {
                        const err = new Error(`HTTP ${res.status}`)
                        err.status = res.status
                        err.isCfChallenge = isCfChallenge
                        throw err
                    }

                    settled = true
                    cleanupOthers(idx)
                    resolve({ proxy, agent })
                })
                .catch(err => {
                    clearTimeout(timer)
                    if (settled) {
                        agent.destroy().catch(() => {})
                        return
                    }

                    agent.destroy().catch(() => {})

                    if (err && err.status === 407) {
                        proxyState.badKeys.add(proxy.key)
                    } else {
                        const causeCode = err && err.cause && err.cause.code
                        if (
                            err && (
                                err.isCfChallenge ||
                                err.status === 429 ||
                                causeCode === 'ECONNREFUSED' ||
                                err.name === 'AbortError' ||
                                err.name === 'TimeoutError'
                            )
                        ) {
                            proxyState.deadEndpoints.add(proxy.endpoint)
                        }
                    }

                    if (typeof onAttemptFail === 'function') onAttemptFail()
                    remaining -= 1
                    if (remaining === 0) {
                        reject(new Error('Batch gagal'))
                    }
                })
        })
    })
}

async function acquireWorkingProxy(probeUrl, excludeEndpoints = new Set()) {
    if (!proxyState.pool.length) {
        await fetchProxyPool()
    }

    for (let pass = 0; pass < 2; pass++) {
        let candidates = buildScanCandidates(excludeEndpoints)
        if (!candidates.length) {
            await fetchProxyPool()
            candidates = buildScanCandidates(excludeEndpoints)
        }

        if (!candidates.length) {
            throw new Error('Tidak ada proxy aktif yang tersedia')
        }

        let scanned = 0
        const total = candidates.length
        updateInline('PROXY', `Scan proxy (0/${total}) ...`)

        for (let i = 0; i < candidates.length; i += SETTINGS.scanBatchSize) {
            const batch = candidates.slice(i, i + SETTINGS.scanBatchSize)
            try {
                const winner = await raceBatch(batch, probeUrl, () => {
                    scanned += 1
                    updateInline('PROXY', `Scan proxy (${scanned}/${total}) ...`)
                })
                proxyState.usedEndpoints.add(winner.proxy.endpoint)
                proxyState.usedKeys.add(winner.proxy.key)
                proxyState.lastEndpoint = winner.proxy.endpoint
                return winner
            } catch {
                continue
            }
        }

        if (proxyState.deadEndpoints.size > 0 && pass === 0) {
            proxyState.deadEndpoints.clear()
            continue
        }
    }

    throw new Error('Tidak ditemukan proxy yang aktif')
}

async function proxyFetch(urlString, options = {}) {
    const targetUrl = new URL(urlString)
    const probeUrl = targetUrl.origin
    const triedEndpoints = new Set()
    let lastError = null

    for (let attempt = 0; attempt < SETTINGS.maxProxyRetries; attempt++) {
        let winner
        try {
            winner = await acquireWorkingProxy(probeUrl, triedEndpoints)
        } catch (err) {
            lastError = err
            break
        }

        const { proxy, agent } = winner

        if (typeof options.onSelected === 'function') {
            options.onSelected(proxy)
        } else {
            endInline('PROXY', `Pakai ${proxy.display}`, '✓')
        }

        const reqHeaders = typeof options.buildHeaders === 'function'
            ? options.buildHeaders()
            : { ...(options.headers || {}) }

        try {
            const response = await uFetch(urlString, {
                method: options.method || 'GET',
                headers: reqHeaders,
                body: options.body || undefined,
                dispatcher: agent,
                signal: AbortSignal.timeout(options.timeout || 60000)
            })

            if (response.status === 407) {
                proxyState.badKeys.add(proxy.key)
                const err = new Error('HTTP 407')
                err.status = 407
                throw err
            }

            if ([403, 408, 429, 500, 502, 503, 504].includes(response.status)) {
                const err = new Error(`HTTP ${response.status}`)
                err.status = response.status
                throw err
            }

            const buffer = Buffer.from(await response.arrayBuffer())

            if (options.expectJson) {
                try {
                    JSON.parse(buffer.toString('utf8'))
                } catch {
                    throw new Error('Respons bukan JSON valid')
                }
            }

            return {
                ok: response.ok,
                status: response.status,
                headers: response.headers,
                buffer,
                proxy: proxy.endpoint,
                proxyDisplay: proxy.display,
                json: async () => JSON.parse(buffer.toString('utf8')),
                text: async () => buffer.toString('utf8')
            }
        } catch (err) {
            lastError = err
            if (err && err.status === 407) {
                proxyState.badKeys.add(proxy.key)
            } else {
                triedEndpoints.add(proxy.endpoint)
            }
        } finally {
            agent.destroy().catch(() => {})
        }
    }

    throw new Error(lastError ? `Semua percobaan proxy gagal: ${lastError.message}` : 'Semua percobaan proxy gagal')
}

function resolveFilePath(rawPath) {
    let cleaned = String(rawPath || '')
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .trim()

    if (
        (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
        (cleaned.startsWith("'") && cleaned.endsWith("'"))
    ) {
        cleaned = cleaned.slice(1, -1).trim()
    }

    if (/^file:\/\//i.test(cleaned)) {
        try {
            cleaned = decodeURIComponent(cleaned.replace(/^file:\/\//i, ''))
        } catch {
            cleaned = cleaned.replace(/^file:\/\//i, '')
        }
    }

    cleaned = cleaned.replace(/\\ /g, ' ')

    if (cleaned === '~') {
        cleaned = os.homedir()
    } else if (cleaned.startsWith('~/')) {
        cleaned = path.join(os.homedir(), cleaned.slice(2))
    }

    const primary = path.isAbsolute(cleaned)
        ? path.normalize(cleaned)
        : path.resolve(process.cwd(), cleaned)

    const candidates = [primary]

    if (primary.startsWith('/storage/emulated/0/')) {
        candidates.push(primary.replace('/storage/emulated/0/', '/sdcard/'))
    } else if (primary.startsWith('/sdcard/')) {
        candidates.push(primary.replace('/sdcard/', '/storage/emulated/0/'))
    }

    for (const candidate of candidates) {
        try {
            if (fs.existsSync(candidate)) {
                return candidate
            }
        } catch {}
    }

    return primary
}

function detectMimeFromBuffer(buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return 'image/jpeg'
    }
    if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
        return 'image/png'
    }
    if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
        return 'image/webp'
    }
    if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'GIF8') {
        return 'image/gif'
    }
    if (buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d) {
        return 'image/bmp'
    }
    if (buffer.length >= 12 && buffer.subarray(4, 12).toString('ascii') === 'ftypavif') {
        return 'image/avif'
    }
    return null
}

function loadImageFromFile(rawFilePath) {
    const filePath = resolveFilePath(rawFilePath)
    if (!filePath) {
        throw new Error('Path foto wajib diisi')
    }

    let stat
    try {
        if (!fs.existsSync(filePath)) {
            throw new Error(`Foto tidak ditemukan: ${filePath}`)
        }
        stat = fs.statSync(filePath)
    } catch (err) {
        if (err && (err.code === 'EACCES' || err.code === 'EPERM')) {
            throw new Error('Akses file ditolak. Jalankan termux-setup-storage di Termux terlebih dahulu')
        }
        throw err
    }

    if (!stat.isFile()) {
        throw new Error('Path yang dimasukkan bukan file')
    }

    let buffer
    try {
        buffer = fs.readFileSync(filePath)
    } catch (err) {
        if (err && (err.code === 'EACCES' || err.code === 'EPERM')) {
            throw new Error('Gagal membaca file. Pastikan izin penyimpanan Termux aktif (termux-setup-storage)')
        }
        throw err
    }

    if (!buffer.length) {
        throw new Error('File foto kosong')
    }

    const ext = path.extname(filePath).toLowerCase()
    const extMime = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.avif': 'image/avif'
    }

    const mimeType = extMime[ext] || detectMimeFromBuffer(buffer) || 'application/octet-stream'
    const fileName = path.basename(filePath)

    writeLog('PARSE', `File dimuat: ${filePath}`, '✓')

    return {
        blob: new Blob([buffer], { type: mimeType }),
        fileName
    }
}

async function loadImageFromUrl(imageUrl) {
    let parsedUrl

    try {
        parsedUrl = new URL(imageUrl)
    } catch {
        throw new Error('URL gambar tidak valid')
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('URL gambar harus menggunakan http atau https')
    }

    writeLog('SCRAPE', 'Mengunduh gambar dari URL ...')

    const response = await proxyFetch(imageUrl, {
        method: 'GET',
        headers: REQUEST_HEADERS,
        timeout: SETTINGS.downloadTimeout
    })

    if (!response.ok) {
        throw new Error(`Gagal mengunduh gambar dari URL: HTTP ${response.status}`)
    }

    const contentType = (response.headers.get('content-type') || '')
        .split(';')[0]
        .trim()
        .toLowerCase()

    if (contentType && !contentType.startsWith('image/') && contentType !== 'application/octet-stream') {
        throw new Error(`URL tidak mengarah ke file gambar (${contentType})`)
    }

    const buffer = response.buffer
    if (!buffer.length) {
        throw new Error('File gambar dari URL kosong')
    }

    const extMap = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
        'image/bmp': 'bmp',
        'image/avif': 'avif'
    }

    const detectedMime = contentType.startsWith('image/')
        ? contentType
        : (detectMimeFromBuffer(buffer) || 'application/octet-stream')

    let fileName = path.basename(parsedUrl.pathname)
    if (!fileName || !path.extname(fileName)) {
        const ext = extMap[detectedMime] || 'jpg'
        fileName = `image.${ext}`
    }

    writeLog('PARSE', `Gambar berhasil diunduh (${fileName})`, '✓')

    return {
        blob: new Blob([buffer], { type: detectedMime }),
        fileName
    }
}

function extractApiMessage(json) {
    if (!json || !json.message) return ''
    if (typeof json.message === 'string') return json.message
    return json.message.en || json.message.msg || ''
}

async function editImage(imageData, editPrompt, ratio = 'match_input_image') {
    if (!editPrompt) {
        throw new Error('Prompt wajib diisi')
    }

    const form = new FormData()
    form.append('target_images', imageData.blob, imageData.fileName)
    form.append('prompt', editPrompt)
    form.append('ratio', ratio)

    const tempResponse = new Response(form)
    const formContentType = tempResponse.headers.get('content-type')
    const formBuffer = Buffer.from(await tempResponse.arrayBuffer())

    writeLog('SCRAPE', 'Mengunggah gambar dan membuat job ...')

    const create = await proxyFetch(`${SERVICE.baseUrl}/create-job`, {
        method: 'POST',
        buildHeaders: () => ({
            ...headers(),
            'Content-Type': formContentType,
            'Content-Length': String(formBuffer.length)
        }),
        body: formBuffer,
        timeout: SETTINGS.createTimeout,
        expectJson: true
    })

    const createJson = await create.json().catch(() => null)

    if (!createJson || !createJson.result || !createJson.result.job_id) {
        throw new Error(extractApiMessage(createJson) || `Gagal membuat job (HTTP ${create.status})`)
    }

    const jobId = createJson.result.job_id
    writeLog('PARSE', `Job berhasil dibuat (${jobId})`, '✓')

    for (let attempt = 0; attempt < SETTINGS.maxAttempts; attempt++) {
        const label = `${attempt + 1}/${SETTINGS.maxAttempts}`

        const response = await proxyFetch(`${SERVICE.baseUrl}/get-job/${jobId}`, {
            method: 'GET',
            buildHeaders: () => headers(),
            timeout: SETTINGS.pollTimeout,
            expectJson: true,
            onSelected: proxy => updateInline('SCRAPE', `Polling ${label} (${proxy.endpoint})`)
        })

        endInline('SCRAPE', `Polling ${label} (${response.proxy})`, '◎')

        const json = await response.json().catch(() => null)

        if (json && json.result && json.result.status === 1) {
            writeLog('PARSE', 'Gambar berhasil diproses', '✓')

            return {
                jobId,
                prompt: editPrompt,
                ratio,
                inputUrl: json.result.input_url,
                outputUrl: json.result.output_url,
                creditsCost: json.result.credits_cost,
                remainingFreeTimes: json.result.remaining_free_times,
                refreshSeconds: json.result.refresh_seconds
            }
        }

        const msg = extractApiMessage(json)
        const isExplicitError = /fail|error|invalid|denied|reject|nsfw|limit|quota|not\s*found|expired|cancel/i.test(msg)
        const isStillProcessing =
            !isExplicitError &&
            json && (
                json.code === 100000 ||
                json.code === 300000 ||
                (json.result && json.result.status === 0) ||
                /process|pending|queue|wait|generat|running|in\s*progress/i.test(msg)
            )

        if (json && json.code && !isStillProcessing) {
            throw new Error(msg || 'Task processing failed')
        }

        await sleep(SETTINGS.pollInterval)
    }

    throw new Error('Timeout menunggu hasil')
}

const ACTIONS = {
    '1': {
        name: 'Path File',
        run: async () => {
            const filePath = await askInput('Masukan Locate File Path')
            const editPrompt = await askInput('Masukan Prompt')
            const ratio = await askInput('Ratio (default: match_input_image)') || 'match_input_image'

            console.log('')
            writeLog('INPUT', 'Source: Path File')
            writeLog('INPUT', `File: ${filePath || '-'}`)
            writeLog('INPUT', `Prompt: ${editPrompt || '-'}`)
            writeLog('INPUT', `Ratio: ${ratio}`)
            console.log('')

            if (!filePath) throw new Error('Path foto wajib diisi')
            if (!editPrompt) throw new Error('Prompt wajib diisi')

            const imageData = loadImageFromFile(filePath)
            return editImage(imageData, editPrompt, ratio)
        }
    },
    '2': {
        name: 'URL Image',
        run: async () => {
            const imageUrl = await askInput('Masukan URL gambar')
            const editPrompt = await askInput('Masukan Prompt')
            const ratio = await askInput('Ratio (default: match_input_image)') || 'match_input_image'

            console.log('')
            writeLog('INPUT', 'Source: URL Image')
            writeLog('INPUT', `URL: ${imageUrl || '-'}`)
            writeLog('INPUT', `Prompt: ${editPrompt || '-'}`)
            writeLog('INPUT', `Ratio: ${ratio}`)
            console.log('')

            if (!imageUrl) throw new Error('URL gambar wajib diisi')
            if (!editPrompt) throw new Error('Prompt wajib diisi')

            const imageData = await loadImageFromUrl(imageUrl)
            return editImage(imageData, editPrompt, ratio)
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
        showHeader('NANO BANANA EDITOR')
        writeLog('INIT', 'Nano Banana Editor initialized', '✓')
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
        writeLog('RESULT', `Proses selesai (${elapsed} ms)`, '✓')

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

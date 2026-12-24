/*
 * Judul : Scanly NSFW Scanner
 * Base URL : https://scanly.co/nsfw-scanner
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scanner gambar berbasis AI untuk mendeteksi konten sensitif atau NSFW. Mendukung input gambar melalui path file lokal maupun URL image. Menggunakan model NSFWJS untuk mengklasifikasikan gambar ke dalam kategori Neutral, Drawing, Sexy, Hentai, dan Porn, serta menampilkan tingkat risiko, persentase prediksi, resolusi, dan hasil analisis keamanan gambar.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://scanly.co/nsfw-scanner';
const MODEL_URL = 'https://scanly.co/assets/models/nsfwjs/';
const FETCH_TIMEOUT_MS = 30000;

const SCRAPER_MENU = {
    '1': 'Path File',
    '2': 'URL Image'
};

const UI = {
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
};

const TAG_COLORS = {
    INIT: UI.cyan,
    INPUT: UI.blue,
    FETCH: UI.yellow,
    PARSE: UI.purple,
    RESULT: UI.green,
    ERROR: UI.red
};

function writeLog(category, message, symbol = '◎') {
    const paint = TAG_COLORS[category] || UI.white;
    const tag = category.padEnd(7, ' ');
    const icon = symbol === '✓'
        ? UI.green(symbol)
        : symbol === '✗'
            ? UI.red(symbol)
            : UI.yellow(symbol);

    console.log(` ${UI.dim('│')} ${paint(tag)} ${icon} ${UI.gray(message)}`);
}

function showHeader(title, width = 62) {
    const border = '─'.repeat(width - 2);
    const spaces = Math.max(0, width - title.length - 2);
    const left = Math.floor(spaces / 2);
    const right = spaces - left;

    console.log('');
    console.log(UI.dim(`┌${border}┐`));
    console.log(
        UI.dim('│') +
        ' '.repeat(left) +
        UI.bold(UI.white(title)) +
        ' '.repeat(right) +
        UI.dim('│')
    );
    console.log(UI.dim(`└${border}┘`));
    console.log('');
}

function showDivider(label = '', width = 44) {
    if (!label) {
        console.log(UI.dim('─'.repeat(width)));
        return;
    }

    const text = `[ ${label} ]`;
    const total = Math.max(4, width - text.length);
    const left = Math.floor(total / 2);
    const right = total - left;

    console.log(
        UI.dim('─'.repeat(left) + '[ ') +
        UI.white(label) +
        UI.dim(' ]' + '─'.repeat(right))
    );
}

function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 1024) {
        return `${bytes || 0} B`;
    }
    const units = ['KB', 'MB', 'GB'];
    let value = bytes / 1024;
    let index = 0;
    while (value >= 1024 && index < units.length - 1) {
        value /= 1024;
        index += 1;
    }
    return `${value.toFixed(2)} ${units[index]}`;
}

function resolveFilePath(input) {
    let raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Path file wajib diisi');
    }
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
        raw = raw.slice(1, -1).trim();
    }
    if (!raw) {
        throw new Error('Path file wajib diisi');
    }
    if (raw === '~') {
        raw = os.homedir();
    } else if (raw.startsWith('~/')) {
        raw = path.join(os.homedir(), raw.slice(2));
    }
    return path.resolve(raw);
}

function parseImageUrl(input) {
    let raw = String(input || '').trim();
    if (!raw) {
        throw new Error('URL gambar wajib diisi');
    }
    if (!/^https?:\/\//i.test(raw)) {
        raw = `https://${raw}`;
    }

    let parsed;
    try {
        parsed = new URL(raw);
    } catch {
        throw new Error('URL gambar tidak valid');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('URL gambar harus menggunakan protokol http atau https');
    }

    return parsed.href;
}

function detectImageFormat(buffer) {
    if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return 'png';
    }
    if (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    ) {
        return 'jpeg';
    }
    if (
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
        return 'webp';
    }
    if (buffer.length >= 6) {
        const header = buffer.toString('ascii', 0, 6);
        if (header === 'GIF87a' || header === 'GIF89a') {
            return 'gif';
        }
    }
    return 'unknown';
}

function isHtmlText(text) {
    return /<(?:html|!doctype|head|body)\b/i.test(text);
}

function getFileNameFromUrl(urlStr, format) {
    const ext = format === 'jpeg' ? 'jpg' : format;
    try {
        const parsed = new URL(urlStr);
        const base = path.basename(decodeURIComponent(parsed.pathname || ''));
        if (base && base !== '/' && base !== '.') {
            return base;
        }
    } catch {
    }
    return `image.${ext}`;
}

function loadPackage(name) {
    try {
        return require(name);
    } catch (error) {
        if (error && error.code === 'MODULE_NOT_FOUND' && String(error.message || '').includes(`'${name}'`)) {
            throw new Error('Dependency belum terinstall. Jalankan: npm install @tensorflow/tfjs nsfwjs jpeg-js pngjs');
        }
        throw error;
    }
}

async function readLocalImage(input) {
    const resolvedPath = resolveFilePath(input);
    let stat;

    try {
        stat = fs.statSync(resolvedPath);
    } catch (error) {
        if (error && error.code === 'ENOENT') {
            throw new Error(`Gambar tidak ditemukan: ${resolvedPath}`);
        }
        throw error;
    }

    if (!stat.isFile()) {
        throw new Error('Path yang dimasukkan bukan file');
    }
    if (stat.size <= 0) {
        throw new Error('File gambar kosong (0 B)');
    }

    const buffer = fs.readFileSync(resolvedPath);
    const format = detectImageFormat(buffer);
    if (format !== 'png' && format !== 'jpeg') {
        throw new Error(`Format gambar (${format}) belum didukung. Gunakan JPG/JPEG atau PNG`);
    }

    return {
        buffer,
        format,
        mode: 'file',
        fileName: path.basename(resolvedPath),
        fileSize: stat.size
    };
}

async function fetchRemoteImage(input) {
    const sourceUrl = parseImageUrl(input);
    let response;

    try {
        response = await fetch(sourceUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0',
                Accept: 'image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5'
            },
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
        });
    } catch (error) {
        if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
            throw new Error('Download gambar timeout (melebihi 30 detik)');
        }
        throw error;
    }

    if (!response.ok) {
        throw new Error(`Gagal mengunduh gambar (HTTP ${response.status})`);
    }

    const contentType = String(response.headers.get('content-type') || '').toLowerCase();
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length) {
        throw new Error('Gambar dari URL kosong (0 B)');
    }

    if (contentType.includes('text/html') || isHtmlText(buffer.subarray(0, 1024).toString('utf8'))) {
        throw new Error('URL mengembalikan halaman HTML, bukan file gambar');
    }

    const format = detectImageFormat(buffer);
    if (format !== 'png' && format !== 'jpeg') {
        throw new Error(`Format gambar (${format}) belum didukung. Gunakan URL gambar JPG/JPEG atau PNG`);
    }

    const resolvedUrl = response.url || sourceUrl;
    return {
        buffer,
        format,
        mode: 'url',
        fileName: getFileNameFromUrl(resolvedUrl, format),
        fileSize: buffer.length,
        sourceUrl,
        resolvedUrl
    };
}

async function scanImage(payload, onProgress = () => {}) {
    const tf = loadPackage('@tensorflow/tfjs');
    const nsfw = loadPackage('nsfwjs');

    let image;
    if (payload.format === 'png') {
        const { PNG } = loadPackage('pngjs');
        image = PNG.sync.read(payload.buffer);
    } else {
        const jpeg = loadPackage('jpeg-js');
        image = jpeg.decode(payload.buffer, { useTArray: true });
    }

    if (!image || !image.width || !image.height || !image.data) {
        throw new Error('Gagal mendekode data piksel gambar');
    }

    const expectedLength = image.width * image.height * 4;
    if (image.data.length !== expectedLength) {
        throw new Error(`Dimensi data piksel tidak sesuai (${image.data.length} !== ${expectedLength})`);
    }

    const pixelData = ArrayBuffer.isView(image.data)
        ? new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength)
        : Uint8Array.from(image.data);

    onProgress('FETCH', 'Memuat model NSFWJS dari Scanly...', '◎');
    const model = await nsfw.load(MODEL_URL);

    const tensor = tf.tidy(() =>
        tf.tensor3d(pixelData, [image.height, image.width, 4])
            .slice([0, 0, 0], [image.height, image.width, 3])
    );

    let predictions;
    try {
        const rawPredictions = await model.classify(tensor, 5);
        predictions = Array.isArray(rawPredictions)
            ? [...rawPredictions].sort((a, b) => (b.probability || 0) - (a.probability || 0))
            : [];
    } finally {
        tensor.dispose();
    }

    if (!predictions.length) {
        throw new Error('Model gagal menghasilkan prediksi untuk gambar ini');
    }

    const scores = {};
    for (const prediction of predictions) {
        if (prediction && prediction.className) {
            scores[prediction.className.toLowerCase()] = prediction.probability || 0;
        }
    }

    const neutral = scores.neutral || 0;
    const drawing = scores.drawing || 0;
    const sexy = scores.sexy || 0;
    const hentai = scores.hentai || 0;
    const porn = scores.porn || 0;

    const explicit = porn + hentai;
    const verdict = explicit > 0.3 ? 'Explicit' : sexy > 0.3 ? 'Suggestive' : 'Safe';
    const percent = value => `${(value * 100).toFixed(1)}%`;
    const dominant = predictions[0];
    const riskScore = Math.min(100, Math.max(0, Math.round(explicit * 100)));

    const result = {
        mode: payload.mode,
        fileName: payload.fileName,
        format: payload.format,
        fileSize: payload.fileSize,
        width: image.width,
        height: image.height,
        verdict,
        description: verdict === 'Explicit'
            ? 'This image likely contains explicit content.'
            : verdict === 'Suggestive'
                ? 'This image may contain suggestive content.'
                : 'No explicit or suggestive content detected.',
        isSafe: verdict === 'Safe',
        riskScore,
        dominantClass: dominant.className,
        dominantProbability: dominant.probability,
        percentages: {
            neutral: percent(neutral),
            drawing: percent(drawing),
            sexy: percent(sexy),
            hentai: percent(hentai),
            porn: percent(porn)
        },
        scores: {
            neutral,
            drawing,
            sexy,
            hentai,
            porn
        },
        predictions
    };

    if (payload.mode === 'url') {
        result.sourceUrl = payload.sourceUrl;
        result.resolvedUrl = payload.resolvedUrl;
    }

    return result;
}

(async () => {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const askInput = label => new Promise(resolve => {
        rl.question(
            `${UI.cyan('[ ? ]')} ${UI.white(label)} ${UI.dim(':')} `,
            ans => resolve(ans.trim())
        );
    });

    const startedAt = Date.now();

    try {
        showHeader('SCANLY NSFW SCANNER');
        writeLog('INIT', 'Scanly NSFW Scanner initialized', '✓');
        console.log('');

        showDivider('SCRAPER MENU');
        console.log('');

        const menuEntries = Object.entries(SCRAPER_MENU);
        const colWidth = 22;

        for (let i = 0; i < menuEntries.length; i += 2) {
            const [leftKey, leftName] = menuEntries[i];
            const leftPlain = `[${leftKey}] ${leftName}`;
            const leftCell =
                `${UI.dim('[')}${UI.cyan(leftKey)}${UI.dim(']')} ${UI.white(leftName)}` +
                ' '.repeat(Math.max(2, colWidth - leftPlain.length));

            const rightItem = menuEntries[i + 1];
            if (rightItem) {
                const [rightKey, rightName] = rightItem;
                const rightCell = `${UI.dim('[')}${UI.cyan(rightKey)}${UI.dim(']')} ${UI.white(rightName)}`;
                console.log(` ${leftCell}${rightCell}`);
            } else {
                console.log(` ${leftCell}`);
            }
        }

        console.log('');
        const selectedRaw = await askInput('Select Menu (1-2, Enter: 1)');
        const selectedKey = selectedRaw ? selectedRaw.replace(/^0+(?=\d)/, '') : '1';
        const chosenMenu = SCRAPER_MENU[selectedKey];

        if (!chosenMenu) {
            throw new Error('Pilihan menu tidak tersedia. Pilih nomor 1 atau 2.');
        }

        let payload;

        if (selectedKey === '1') {
            const filePath = await askInput('Masukan Path File');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${filePath || '-'}`, '◎');
            console.log('');

            writeLog('FETCH', 'Membaca file gambar lokal...', '◎');
            payload = await readLocalImage(filePath);
        } else {
            const imageUrl = await askInput('URL Image');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${imageUrl || '-'}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengunduh gambar dari URL...', '◎');
            payload = await fetchRemoteImage(imageUrl);
        }

        writeLog('FETCH', `Memindai ${payload.fileName} [${payload.format}] (${formatBytes(payload.fileSize)})...`, '◎');
        const result = await scanImage(payload, (tag, msg, sym) => writeLog(tag, msg, sym));
        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', `Verdict: ${result.verdict} | Dominant: ${result.dominantClass} (${(result.dominantProbability * 100).toFixed(1)}%) | Risk: ${result.riskScore}%`, '✓');
        console.log('');
        writeLog('RESULT', `Selesai dalam ${elapsed} ms`, '✓');
        console.log('');

        console.log(UI.dim('[ ') + UI.white('RESPONSE API') + UI.dim(' ]'));
        console.log(JSON.stringify({
            creator: CREATOR,
            status: true,
            source: SOURCE,
            result
        }, null, 4));
        console.log('');
    } catch (error) {
        console.log('');
        writeLog('ERROR', error.message || 'Terjadi kesalahan', '✗');
        console.log('');

        console.log(UI.dim('[ ') + UI.white('RESPONSE API') + UI.dim(' ]'));
        console.log(JSON.stringify({
            creator: CREATOR,
            status: false,
            source: SOURCE,
            message: error.message || 'Terjadi kesalahan'
        }, null, 4));
        console.log('');

        process.exitCode = 1;
    } finally {
        rl.close();
    }
})();

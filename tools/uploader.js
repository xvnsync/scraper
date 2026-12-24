/*
 * Judul : Chalxz Uploader
 * Base URL : https://uploader.chalxz.my.id/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Mengunggah berbagai jenis file seperti gambar, video, audio, dokumen, arsip, aplikasi, dan file lainnya ke Chalxz Uploader. Mendukung upload hingga 20 file sekaligus menggunakan path file lokal, deteksi MIME type otomatis, serta menampilkan URL hasil upload untuk setiap file.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://uploader.chalxz.my.id/';
const UPLOAD_URL = 'https://uploader.chalxz.my.id/api/upload';
const MAX_FILES = 20;
const UPLOAD_TIMEOUT_MS = 300000;

const MIME_TYPES = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.mkv': 'video/x-matroska',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.flac': 'audio/flac',
    '.pdf': 'application/pdf',
    '.zip': 'application/zip',
    '.rar': 'application/vnd.rar',
    '.7z': 'application/x-7z-compressed',
    '.tar': 'application/x-tar',
    '.gz': 'application/gzip',
    '.txt': 'text/plain',
    '.json': 'application/json',
    '.js': 'application/javascript',
    '.html': 'text/html',
    '.css': 'text/css',
    '.apk': 'application/vnd.android.package-archive',
    '.jar': 'application/java-archive'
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
    UPLOAD: UI.yellow,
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

function stripWrappingQuotes(value) {
    if (value.length >= 2) {
        const first = value[0];
        const last = value[value.length - 1];
        if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
            const inner = value.slice(1, -1);
            if (!inner.includes(first)) {
                return inner.trim();
            }
        }
    }
    return value;
}

function resolveSinglePath(input) {
    let raw = stripWrappingQuotes(String(input || '').trim());
    if (!raw) {
        return '';
    }
    if (raw === '~') {
        raw = os.homedir();
    } else if (raw.startsWith('~/')) {
        raw = path.join(os.homedir(), raw.slice(2));
    }
    return path.resolve(raw);
}

function splitFileInputs(raw) {
    const tokens = [];
    let current = '';
    let quote = null;

    for (let i = 0; i < raw.length; i += 1) {
        const ch = raw[i];
        if (quote) {
            current += ch;
            if (ch === quote) {
                quote = null;
            }
            continue;
        }
        if ((ch === '"' || ch === "'") && !current.trim()) {
            quote = ch;
            current += ch;
            continue;
        }
        if (ch === ',') {
            const trimmed = current.trim();
            if (trimmed) {
                tokens.push(trimmed);
            }
            current = '';
            continue;
        }
        current += ch;
    }

    const trimmed = current.trim();
    if (trimmed) {
        tokens.push(trimmed);
    }
    return tokens;
}

function parseFilePaths(input) {
    const raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Path file wajib diisi');
    }

    const singleCandidate = resolveSinglePath(raw);
    if (singleCandidate && fs.existsSync(singleCandidate)) {
        return [singleCandidate];
    }

    const parts = splitFileInputs(raw).map(resolveSinglePath).filter(Boolean);
    if (!parts.length) {
        throw new Error('Path file wajib diisi');
    }
    if (parts.length > MAX_FILES) {
        throw new Error(`Maksimal ${MAX_FILES} file sekaligus`);
    }
    return parts;
}

function isHtmlText(text) {
    return /<(?:html|!doctype|head|body)\b/i.test(text);
}

async function uploadFiles(input, onProgress = () => {}) {
    const filePaths = parseFilePaths(input);
    const prepared = [];
    let totalBytes = 0;

    for (const filePath of filePaths) {
        let stat;
        try {
            stat = fs.statSync(filePath);
        } catch (error) {
            if (error && error.code === 'ENOENT') {
                throw new Error(`File tidak ditemukan: ${filePath}`);
            }
            throw error;
        }

        if (!stat.isFile()) {
            throw new Error(`Path bukan file: ${filePath}`);
        }
        if (stat.size <= 0) {
            throw new Error(`File kosong (0 B): ${filePath}`);
        }

        const fileName = path.basename(filePath);
        const ext = path.extname(fileName).toLowerCase();
        const mimeType = MIME_TYPES[ext] || 'application/octet-stream';

        totalBytes += stat.size;
        prepared.push({ filePath, fileName, mimeType, size: stat.size });
    }

    const form = new FormData();
    for (const item of prepared) {
        const buffer = fs.readFileSync(item.filePath);
        form.append('files', new Blob([buffer], { type: item.mimeType }), item.fileName);
    }

    const targetLabel = prepared.length === 1
        ? prepared[0].fileName
        : `${prepared.length} file`;
    onProgress('UPLOAD', `Mengupload ${targetLabel} (${formatBytes(totalBytes)}) ke Chalxz Uploader...`, '◎');

    let response;
    try {
        response = await fetch(UPLOAD_URL, {
            method: 'POST',
            body: form,
            headers: {
                'User-Agent': 'Mozilla/5.0'
            },
            signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS)
        });
    } catch (error) {
        if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
            throw new Error('Upload timeout (melebihi 5 menit)');
        }
        throw error;
    }

    const rawText = await response.text();
    if (/Just a moment\.\.\.|Attention Required!|cf-browser-verification|challenge-platform|Verify you are human/i.test(rawText)) {
        throw new Error('Terkena Cloudflare challenge saat upload ke Chalxz Uploader');
    }

    let json = null;
    if (rawText) {
        try {
            json = JSON.parse(rawText);
        } catch {
            json = null;
        }
    }

    if (!response.ok) {
        const detail = json?.error || json?.message || (
            rawText && !isHtmlText(rawText)
                ? rawText.replace(/\s+/g, ' ').trim().slice(0, 180)
                : ''
        );
        throw new Error(detail ? `Request failed with HTTP ${response.status}: ${detail}` : `Request failed with HTTP ${response.status}`);
    }

    if (!json || typeof json !== 'object') {
        throw new Error('Respons server bukan JSON yang valid');
    }

    if (!json.ok) {
        throw new Error(json.error || json.message || 'Upload gagal');
    }

    return {
        files: json.files,
        totalFiles: prepared.length,
        totalBytes
    };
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
        showHeader('CHALXZ UPLOADER');
        writeLog('INIT', 'Chalxz Uploader initialized', '✓');
        console.log('');

        const target = await askInput('Masukan Path File');

        console.log('');
        writeLog('INPUT', `Target: ${target || '-'}`, '◎');
        console.log('');

        const uploaded = await uploadFiles(target, (tag, msg, sym) => writeLog(tag, msg, sym));
        const elapsed = Date.now() - startedAt;
        const count = Array.isArray(uploaded.files) ? uploaded.files.length : uploaded.totalFiles;

        writeLog('PARSE', `${count} file berhasil diupload (${formatBytes(uploaded.totalBytes)})`, '✓');
        console.log('');
        writeLog('RESULT', `Selesai dalam ${elapsed} ms`, '✓');
        console.log('');

        console.log(UI.dim('[ ') + UI.white('RESPONSE API') + UI.dim(' ]'));
        console.log(JSON.stringify({
            creator: CREATOR,
            status: true,
            source: SOURCE,
            result: {
                files: uploaded.files
            }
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

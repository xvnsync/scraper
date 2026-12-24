/*
 * Judul : Decompiler
 * Base URL : https://www.decompiler.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Decompiler untuk mengunggah dan membongkar berbagai jenis file seperti APK, DEX, JAR, EXE, DLL, MSI, Python PYC, JavaScript, Lua, Roblox, dan format lainnya yang didukung. Mendukung input file lokal, deteksi tipe file otomatis, serta menghasilkan URL hasil decompile yang dapat dibuka untuk melihat kode atau struktur file.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://www.decompiler.com/';
const UPLOAD_URL = 'https://www.decompiler.com/upload';
const UPLOAD_TIMEOUT_MS = 300000;

const SUPPORTED_TYPES = [
    'exe', 'dll', 'msi', 'cab', 'dmg',
    'jar', 'war', 'ear', 'class',
    'apk', 'xapk', 'aab', 'aar', 'apkm', 'apks', 'dex', 'smali',
    'pyc', 'pyo', 'rpyc', 'rpa',
    'luac', 'lub', 'luau', 'luajit',
    'rbxl', 'rbxm', 'rbxlx', 'rbxmx',
    'js', 'mjs', 'cjs', 'map', 'hbc', 'bundle',
    'bsp', 'swf', 'asar', 'smx', 'amxx'
];

const SUPPORTED_TYPE_SET = new Set(SUPPORTED_TYPES);

const MIME_TYPES = {
    jar: 'application/java-archive',
    war: 'application/java-archive',
    ear: 'application/java-archive',
    class: 'application/java-vm',
    apk: 'application/vnd.android.package-archive',
    msi: 'application/x-msi',
    cab: 'application/vnd.ms-cab-compressed',
    dmg: 'application/x-apple-diskimage',
    js: 'application/javascript',
    mjs: 'application/javascript',
    cjs: 'application/javascript',
    map: 'application/json',
    swf: 'application/x-shockwave-flash'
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

function isHtmlText(text) {
    return /<(?:html|!doctype|head|body)\b/i.test(text);
}

function extractResultUrl(rawText) {
    const text = String(rawText || '').trim();
    if (!text) {
        throw new Error('Respons server kosong atau upload gagal');
    }
    if (/Just a moment\.\.\.|Attention Required!|cf-browser-verification|challenge-platform|Verify you are human/i.test(text)) {
        throw new Error('Terkena Cloudflare challenge saat upload ke decompiler.com');
    }
    if (isHtmlText(text)) {
        throw new Error('Server mengembalikan halaman HTML, bukan URL hasil decompile');
    }
    if (!/^https?:\/\/(?:www\.)?decompiler\.com\/\S+$/i.test(text)) {
        const clean = text.replace(/\s+/g, ' ').trim().slice(0, 200);
        throw new Error(clean || 'Upload gagal');
    }
    try {
        return new URL(text).href;
    } catch {
        throw new Error('URL hasil decompile tidak valid');
    }
}

async function decompileFile(input, onProgress = () => {}) {
    const resolvedPath = resolveFilePath(input);
    let stat;

    try {
        stat = fs.statSync(resolvedPath);
    } catch (error) {
        if (error && error.code === 'ENOENT') {
            throw new Error(`File tidak ditemukan: ${resolvedPath}`);
        }
        throw error;
    }

    if (!stat.isFile()) {
        throw new Error('Path yang dimasukkan bukan file');
    }
    if (stat.size <= 0) {
        throw new Error('File kosong (0 B)');
    }

    const fileName = path.basename(resolvedPath);
    const type = path.extname(fileName).slice(1).toLowerCase();
    if (!SUPPORTED_TYPE_SET.has(type)) {
        const typeLabel = type ? `.${type}` : 'tanpa ekstensi';
        throw new Error(`Tipe ${typeLabel} tidak didukung. Tipe yang didukung: ${SUPPORTED_TYPES.join(', ')}`);
    }

    const mimeType = MIME_TYPES[type] || 'application/octet-stream';
    const fileSize = stat.size;
    const sizeLabel = formatBytes(fileSize);

    onProgress('UPLOAD', `Mengupload ${fileName} [${type}] (${sizeLabel}) ke decompiler.com...`, '◎');

    const fileBuffer = fs.readFileSync(resolvedPath);
    const form = new FormData();
    form.append('file', new Blob([fileBuffer], { type: mimeType }), fileName);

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
    if (!response.ok) {
        const detail = rawText && !isHtmlText(rawText)
            ? rawText.replace(/\s+/g, ' ').trim().slice(0, 180)
            : '';
        throw new Error(detail ? `Request failed with HTTP ${response.status}: ${detail}` : `Request failed with HTTP ${response.status}`);
    }

    const resultUrl = extractResultUrl(rawText);

    return {
        fileName,
        type,
        fileSize,
        resultUrl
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
        showHeader('DECOMPILER');
        writeLog('INIT', 'Decompiler initialized', '✓');
        console.log('');

        const target = await askInput('Path file (jar/apk/exe/js/pyc/...)');

        console.log('');
        writeLog('INPUT', `Target: ${target || '-'}`, '◎');
        console.log('');

        const result = await decompileFile(target, (tag, msg, sym) => writeLog(tag, msg, sym));
        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', `${result.fileName} [${result.type}] (${formatBytes(result.fileSize)}) -> URL diterima`, '✓');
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

/*
 * Judul : All Media Downloader Scraper
 * Base URL : https://rizzuy.web.id/tools/alldownloader
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper All Media Downloader untuk mengambil informasi media dan opsi download dari berbagai platform yang didukung. Mendukung ekstraksi platform, URL, judul, nama uploader, durasi, thumbnail, serta pilihan download berdasarkan format dan kualitas yang tersedia. Menghasilkan direct URL maupun link download untuk setiap opsi media.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const BASE_URL = 'https://rizzuy.web.id';
const SOURCE = `${BASE_URL}/tools/alldownloader`;
const INFO_URL = `${BASE_URL}/api/tools/downloader/info`;
const FILE_URL = `${BASE_URL}/api/tools/downloader/file`;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const PAGE_TIMEOUT_MS = 60000;
const INFO_TIMEOUT_MS = 120000;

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

function truncateText(text, maxLen = 48) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '-';
    return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

function parseMediaUrl(input) {
    let raw = String(input || '').trim();
    if (!raw) {
        throw new Error('URL media wajib diisi');
    }
    if (!/^https?:\/\//i.test(raw)) {
        raw = `https://${raw}`;
    }

    let parsed;
    try {
        parsed = new URL(raw);
    } catch {
        throw new Error('URL media tidak valid');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('URL media harus menggunakan protokol http atau https');
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
        throw new Error('Hostname URL media tidak valid');
    }

    return parsed.href;
}

function extractCookies(headers) {
    const cookieMap = new Map();
    let rawList = [];

    if (headers && typeof headers.getSetCookie === 'function') {
        rawList = headers.getSetCookie();
    } else {
        const combined = headers ? (headers.get('set-cookie') || '') : '';
        if (combined) {
            rawList = combined.split(/,(?=\s*[^;=,\s]+=)/);
        }
    }

    for (const entry of rawList) {
        const pair = String(entry || '').split(';')[0].trim();
        const eqIdx = pair.indexOf('=');
        if (eqIdx > 0) {
            const name = pair.slice(0, eqIdx).trim();
            if (name) {
                cookieMap.set(name, pair);
            }
        }
    }

    return [...cookieMap.values()].join('; ');
}

function isHtmlText(text) {
    return /<(?:html|!doctype|head|body)\b/i.test(text);
}

function isCloudflareChallenge(response, text) {
    if (response.headers.get('cf-mitigated') === 'challenge') {
        return true;
    }
    if (response.ok) {
        return false;
    }
    return /Just a moment\.\.\.|Attention Required!|cf-browser-verification|Verify you are human/i.test(text);
}

function buildDownloadUrl(targetUrl, optionId) {
    if (optionId === undefined || optionId === null || optionId === '') {
        return null;
    }
    const dlUrl = new URL(FILE_URL);
    dlUrl.searchParams.set('url', targetUrl);
    dlUrl.searchParams.set('option', String(optionId));
    return dlUrl.href;
}

async function fetchMediaInfo(input, onProgress = () => {}) {
    const targetUrl = parseMediaUrl(input);

    onProgress('FETCH', 'Mengambil sesi dari rizzuy.web.id...', '◎');

    let page;
    try {
        page = await fetch(SOURCE, {
            headers: {
                'User-Agent': USER_AGENT,
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7'
            },
            signal: AbortSignal.timeout(PAGE_TIMEOUT_MS)
        });
    } catch (error) {
        if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
            throw new Error('Timeout saat mengambil sesi (melebihi 60 detik)');
        }
        throw error;
    }

    const pageText = await page.text();
    if (isCloudflareChallenge(page, pageText)) {
        throw new Error('Terkena Cloudflare challenge saat membuka rizzuy.web.id');
    }
    if (!page.ok) {
        throw new Error(`Gagal membuka halaman alldownloader (HTTP ${page.status})`);
    }

    const cookie = extractCookies(page.headers);
    const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
        Origin: BASE_URL,
        Referer: SOURCE,
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty'
    };
    if (cookie) {
        headers.Cookie = cookie;
    }

    onProgress('FETCH', 'Mengambil info & opsi download media...', '◎');

    let response;
    try {
        response = await fetch(INFO_URL, {
            method: 'POST',
            headers,
            body: JSON.stringify({ url: targetUrl }),
            signal: AbortSignal.timeout(INFO_TIMEOUT_MS)
        });
    } catch (error) {
        if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
            throw new Error('Timeout saat mengambil info media (melebihi 120 detik)');
        }
        throw error;
    }

    const rawText = await response.text();
    if (isCloudflareChallenge(response, rawText)) {
        throw new Error('Terkena Cloudflare challenge saat memanggil API alldownloader');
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
        throw new Error(json.error || json.message || `Request failed with HTTP ${response.status}`);
    }

    const data = json.data;
    if (!data || typeof data !== 'object') {
        throw new Error('Data media tidak ditemukan dalam respons server');
    }

    const rawOptions = Array.isArray(data.options) ? data.options : [];
    const options = rawOptions
        .filter(option => option && typeof option === 'object')
        .map(option => ({
            id: option.id ?? null,
            kind: option.kind ?? null,
            label: option.label ?? null,
            detail: option.detail ?? null,
            ext: option.ext ?? null,
            directUrl: option.directUrl || null,
            downloadUrl: buildDownloadUrl(targetUrl, option.id)
        }));

    return {
        platform: data.platform ?? null,
        url: data.url || targetUrl,
        title: data.title ?? null,
        uploader: data.uploader ?? null,
        duration: data.duration ?? null,
        durationLabel: data.durationLabel ?? null,
        thumbnail: data.thumbnail ?? null,
        options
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
        showHeader('ALL MEDIA DOWNLOADER');
        writeLog('INIT', 'All Media Downloader initialized', '✓');
        console.log('');

        const target = await askInput('Masukan URL media');

        console.log('');
        writeLog('INPUT', `Target: ${target || '-'}`, '◎');
        console.log('');

        const result = await fetchMediaInfo(target, (tag, msg, sym) => writeLog(tag, msg, sym));
        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', `${result.platform || '-'} | ${truncateText(result.title)} (${result.options.length} opsi)`, '✓');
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

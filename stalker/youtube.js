/*
 * Judul : YouTube Channel Stalker
 * Base URL : https://www.youtube.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper YouTube untuk mengambil informasi lengkap channel berdasarkan handle, Channel ID, atau URL channel. Mendukung ekstraksi nama channel, handle, deskripsi, keywords, jumlah subscriber, video, total views, negara, tanggal bergabung, foto profil, serta URL channel. Mengambil data dari halaman publik YouTube tanpa memerlukan API key maupun login.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://www.youtube.com/';
const RESERVED_PATHS = new Set([
    'watch',
    'shorts',
    'playlist',
    'results',
    'feed',
    'gaming',
    'live',
    'podcasts',
    'premium',
    'account',
    'redirect'
]);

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

function normalizeUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('//')) return `https:${trimmed}`;
    return trimmed;
}

function extractText(node) {
    if (!node) return null;
    if (typeof node === 'string') return node.trim() || null;
    if (typeof node.content === 'string') return node.content.trim() || null;
    if (typeof node.simpleText === 'string') return node.simpleText.trim() || null;
    if (Array.isArray(node.runs)) {
        const joined = node.runs.map(part => part?.text || '').join('').trim();
        return joined || null;
    }
    return null;
}

function extractBalancedJson(text, startIdx) {
    if (startIdx < 0 || text[startIdx] !== '{') return null;
    let depth = 0;
    let inString = false;
    let escape = false;

    for (let i = startIdx; i < text.length; i += 1) {
        const ch = text[i];
        if (escape) {
            escape = false;
            continue;
        }
        if (ch === '\\' && inString) {
            escape = true;
            continue;
        }
        if (ch === '"') {
            inString = !inString;
            continue;
        }
        if (inString) continue;
        if (ch === '{') {
            depth += 1;
        } else if (ch === '}') {
            depth -= 1;
            if (depth === 0) {
                return text.slice(startIdx, i + 1);
            }
        }
    }

    return null;
}

function extractYtInitialData(html) {
    const markerRegex = /(?:var\s+ytInitialData|window\[["']ytInitialData["']\])\s*=\s*/g;
    let match;

    while ((match = markerRegex.exec(html)) !== null) {
        let braceIdx = match.index + match[0].length;
        while (braceIdx < html.length && /\s/.test(html[braceIdx])) {
            braceIdx += 1;
        }
        if (html[braceIdx] !== '{') continue;

        const rawJson = extractBalancedJson(html, braceIdx);
        if (!rawJson) continue;

        try {
            const parsed = JSON.parse(rawJson);
            if (parsed && typeof parsed === 'object') {
                return parsed;
            }
        } catch {
            continue;
        }
    }

    throw new Error('Data channel tidak ditemukan');
}

function findByKey(root, targetKey) {
    if (!root || typeof root !== 'object') return null;
    const stack = [root];
    const visited = new Set();

    while (stack.length > 0) {
        const current = stack.pop();
        if (!current || typeof current !== 'object' || visited.has(current)) continue;
        visited.add(current);

        if (Object.prototype.hasOwnProperty.call(current, targetKey) && current[targetKey]) {
            return current[targetKey];
        }

        if (Array.isArray(current)) {
            for (let i = current.length - 1; i >= 0; i -= 1) {
                if (current[i] && typeof current[i] === 'object') {
                    stack.push(current[i]);
                }
            }
        } else {
            const values = Object.values(current);
            for (let i = values.length - 1; i >= 0; i -= 1) {
                if (values[i] && typeof values[i] === 'object') {
                    stack.push(values[i]);
                }
            }
        }
    }

    return null;
}

function parseChannelInput(input) {
    const raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Handle, Channel ID, atau URL channel wajib diisi');
    }

    if (/^https?:\/\//i.test(raw)) {
        let url;
        try {
            url = new URL(raw);
        } catch {
            throw new Error('URL channel YouTube tidak valid');
        }
        if (!/(^|\.)youtube\.com$/i.test(url.hostname)) {
            throw new Error('URL harus berasal dari youtube.com');
        }

        const parts = url.pathname.split('/').filter(Boolean);
        if (!parts.length) {
            throw new Error('URL harus mengarah ke halaman channel YouTube');
        }

        const first = parts[0];
        const lowerFirst = first.toLowerCase();
        if (RESERVED_PATHS.has(lowerFirst)) {
            throw new Error('URL harus berupa halaman channel, bukan video atau playlist');
        }

        if (first.startsWith('@')) {
            const cleanHandle = decodeURIComponent(first.slice(1)).trim();
            if (!cleanHandle) {
                throw new Error('Handle channel pada URL tidak valid');
            }
            const baseUrl = `https://www.youtube.com/@${encodeURIComponent(cleanHandle)}`;
            return {
                fetchUrl: `${baseUrl}/about`,
                baseUrl,
                isHandle: true,
                rawHandle: cleanHandle
            };
        }

        if (lowerFirst === 'channel' && parts[1]) {
            const channelId = decodeURIComponent(parts[1]).trim();
            const baseUrl = `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`;
            return {
                fetchUrl: `${baseUrl}/about`,
                baseUrl,
                isHandle: false,
                rawHandle: null
            };
        }

        if ((lowerFirst === 'c' || lowerFirst === 'user') && parts[1]) {
            const slug = decodeURIComponent(parts[1]).trim();
            const baseUrl = `https://www.youtube.com/${lowerFirst}/${encodeURIComponent(slug)}`;
            return {
                fetchUrl: `${baseUrl}/about`,
                baseUrl,
                isHandle: false,
                rawHandle: null
            };
        }

        const legacySlug = decodeURIComponent(first).trim();
        const baseUrl = `https://www.youtube.com/${encodeURIComponent(legacySlug)}`;
        return {
            fetchUrl: `${baseUrl}/about`,
            baseUrl,
            isHandle: false,
            rawHandle: null
        };
    }

    if (/^UC[A-Za-z0-9_-]{22}$/.test(raw)) {
        const baseUrl = `https://www.youtube.com/channel/${raw}`;
        return {
            fetchUrl: `${baseUrl}/about`,
            baseUrl,
            isHandle: false,
            rawHandle: null
        };
    }

    const cleanHandle = raw.replace(/^@+/, '').trim();
    if (!cleanHandle || /[\s/?#]/.test(cleanHandle)) {
        throw new Error('Format handle YouTube tidak valid');
    }

    const baseUrl = `https://www.youtube.com/@${encodeURIComponent(cleanHandle)}`;
    return {
        fetchUrl: `${baseUrl}/about`,
        baseUrl,
        isHandle: true,
        rawHandle: cleanHandle
    };
}

function extractHeaderMeta(data) {
    const viewModel = data?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel;
    const rows = viewModel?.metadata?.contentMetadataViewModel?.metadataRows || [];
    const texts = [];

    for (const row of rows) {
        const parts = Array.isArray(row?.metadataParts) ? row.metadataParts : [];
        for (const part of parts) {
            const value = extractText(part?.text);
            if (value) texts.push(value);
        }
    }

    const c4 = data?.header?.c4TabbedHeaderRenderer || null;
    const handle = texts.find(text => text.startsWith('@'))
        || extractText(c4?.channelHandleText)
        || null;
    const subscribers = texts.find(text => /\bsubscribers?\b/i.test(text))
        || extractText(c4?.subscriberCountText)
        || null;
    const videos = texts.find(text => /\bvideos?\b/i.test(text))
        || extractText(c4?.videosCountText)
        || null;

    const thumbCandidates = [
        ...(Array.isArray(viewModel?.image?.decoratedAvatarViewModel?.avatar?.avatarViewModel?.image?.sources)
            ? viewModel.image.decoratedAvatarViewModel.avatar.avatarViewModel.image.sources
            : []),
        ...(Array.isArray(c4?.avatar?.thumbnails) ? c4.avatar.thumbnails : [])
    ];

    return { handle, subscribers, videos, thumbCandidates };
}

function pickBestAvatar(metaThumbs, headerThumbs) {
    const candidates = [
        ...(Array.isArray(metaThumbs) ? metaThumbs : []),
        ...(Array.isArray(headerThumbs) ? headerThumbs : [])
    ].filter(item => item && item.url);

    if (!candidates.length) return null;
    candidates.sort((a, b) => (a.width || 0) - (b.width || 0));
    return normalizeUrl(candidates[candidates.length - 1].url);
}

function extractHandle(meta, about, headerMeta, parsed) {
    if (headerMeta.handle) return headerMeta.handle;

    const urlSources = [
        about?.canonicalChannelUrl,
        meta?.vanityChannelUrl,
        meta?.channelUrl
    ];
    for (const src of urlSources) {
        if (typeof src !== 'string') continue;
        const match = src.match(/\/(@[^/?#]+)/);
        if (match && match[1]) {
            try {
                return decodeURIComponent(match[1]);
            } catch {
                return match[1];
            }
        }
    }

    return parsed.isHandle && parsed.rawHandle ? `@${parsed.rawHandle}` : null;
}

async function stalkChannel(input) {
    const parsed = parseChannelInput(input);
    const response = await fetch(parsed.fetchUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9'
        },
        signal: AbortSignal.timeout(20000)
    });

    if (response.url && /consent\.youtube\.com/i.test(response.url)) {
        throw new Error('Akses diarahkan ke halaman consent YouTube');
    }
    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }

    const html = await response.text();
    const data = extractYtInitialData(html);
    const meta = data?.metadata?.channelMetadataRenderer;
    if (!meta) {
        throw new Error('Channel tidak ditemukan');
    }

    const about = findByKey(data, 'aboutChannelViewModel') || {};
    const headerMeta = extractHeaderMeta(data);
    const handle = extractHandle(meta, about, headerMeta, parsed);
    const avatar = pickBestAvatar(meta?.avatar?.thumbnails, headerMeta.thumbCandidates);
    const channelUrl = normalizeUrl(about?.canonicalChannelUrl)
        || normalizeUrl(meta?.vanityChannelUrl)
        || (handle ? `https://www.youtube.com/@${encodeURIComponent(handle.slice(1))}` : null)
        || normalizeUrl(meta?.channelUrl)
        || parsed.baseUrl;

    return {
        channelId: meta.externalId || about.channelId || null,
        handle,
        name: meta.title || null,
        description: about.description || meta.description || null,
        keywords: meta.keywords || null,
        subscribers: about.subscriberCountText || headerMeta.subscribers || null,
        videos: about.videoCountText || headerMeta.videos || null,
        totalViews: about.viewCountText || null,
        country: about.country || null,
        joined: extractText(about.joinedDateText) || null,
        avatar,
        url: channelUrl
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
        showHeader('YOUTUBE STALKER');
        writeLog('INIT', 'YouTube Stalker initialized', '✓');
        console.log('');

        const target = await askInput('Handle / Channel ID / URL');

        console.log('');
        writeLog('INPUT', `Target: ${target || '-'}`, '◎');
        console.log('');

        writeLog('FETCH', 'Mengambil data channel publik YouTube...', '◎');
        const result = await stalkChannel(target);

        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', `${result.name || '-'} (${result.subscribers || '-'} | ${result.videos || '-'})`, '✓');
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

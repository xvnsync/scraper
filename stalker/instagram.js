/*
 * Judul : Instagram User Stalker
 * Base URL : https://www.instagram.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper Instagram untuk mengambil informasi profil pengguna berdasarkan username atau URL profil. Mendukung ekstraksi User ID, username, nama lengkap, bio, status verified, akun private, jumlah followers, following, postingan, tautan pada bio, serta foto profil. Mengambil data dari halaman profil publik Instagram tanpa memerlukan login secara langsung.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://www.instagram.com/';
const RESERVED_PATHS = new Set([
    'p',
    'reel',
    'reels',
    'stories',
    'explore',
    'accounts',
    'direct',
    'tv',
    'tags',
    'locations'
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

function decodeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&#(\d+);/g, (_, dec) => {
            const code = Number(dec);
            return Number.isFinite(code) ? String.fromCodePoint(code) : _;
        })
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
            const code = parseInt(hex, 16);
            return Number.isFinite(code) ? String.fromCodePoint(code) : _;
        })
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;|&apos;/g, "'")
        .replace(/&nbsp;/g, ' ');
}

function decodeJsonString(raw) {
    if (raw === null || raw === undefined) return null;
    try {
        return JSON.parse(`"${raw}"`);
    } catch {
        return raw;
    }
}

function getMetaContent(html, property) {
    const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = [
        new RegExp(`<meta\\b[^>]*property=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`, 'i'),
        new RegExp(`<meta\\b[^>]*content=["']([^"']*)["'][^>]*property=["']${escaped}["'][^>]*>`, 'i')
    ];
    for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match && match[1]) {
            return decodeHtml(match[1]);
        }
    }
    return '';
}

function extractBalancedJson(text, startIdx, openChar, closeChar) {
    if (startIdx < 0 || text[startIdx] !== openChar) return null;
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
        if (ch === openChar) {
            depth += 1;
        } else if (ch === closeChar) {
            depth -= 1;
            if (depth === 0) {
                return text.slice(startIdx, i + 1);
            }
        }
    }
    return null;
}

function extractJsonKey(text, key, openChar, closeChar) {
    const marker = `"${key}":`;
    const idx = text.indexOf(marker);
    if (idx === -1) return null;
    const afterMarker = idx + marker.length;
    const start = text.indexOf(openChar, afterMarker);
    if (start === -1 || !/^\s*$/.test(text.slice(afterMarker, start))) return null;
    const raw = extractBalancedJson(text, start, openChar, closeChar);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function parseUsername(input) {
    const raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Username atau URL profil Instagram wajib diisi');
    }

    let candidate = raw;
    if (/^https?:\/\//i.test(raw)) {
        let url;
        try {
            url = new URL(raw);
        } catch {
            throw new Error('URL profil Instagram tidak valid');
        }
        if (!/(^|\.)instagram\.com$/i.test(url.hostname)) {
            throw new Error('URL harus berasal dari instagram.com');
        }
        const parts = url.pathname.split('/').filter(Boolean);
        if (!parts.length || RESERVED_PATHS.has(parts[0].toLowerCase())) {
            throw new Error('URL harus berupa halaman profil Instagram');
        }
        candidate = parts[0];
    } else {
        candidate = raw.replace(/^@+/, '').trim();
    }

    if (!/^[A-Za-z0-9._]{1,30}$/.test(candidate)) {
        throw new Error('Format username Instagram tidak valid');
    }
    return candidate;
}

function extractUserScope(html, username) {
    const xigMarker = '"xig_user_by_username":';
    const xigIdx = html.indexOf(xigMarker);
    if (xigIdx !== -1) {
        const afterMarker = xigIdx + xigMarker.length;
        const objStart = html.indexOf('{', afterMarker);
        if (objStart !== -1 && /^\s*$/.test(html.slice(afterMarker, objStart))) {
            const rawObj = extractBalancedJson(html, objStart, '{', '}');
            if (rawObj) {
                try {
                    return { xigUser: JSON.parse(rawObj), scope: rawObj };
                } catch {
                    return { xigUser: null, scope: rawObj };
                }
            }
        }
    }

    const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = html.match(new RegExp(`"username":"${escaped}"`, 'i'));
    if (match && typeof match.index === 'number') {
        const start = Math.max(0, match.index - 2500);
        const end = Math.min(html.length, match.index + 4500);
        return { xigUser: null, scope: html.slice(start, end) };
    }

    return { xigUser: null, scope: html };
}

function parseBioLinks(rawLinks) {
    if (!Array.isArray(rawLinks)) return [];
    const links = [];

    for (const link of rawLinks) {
        if (!link || typeof link !== 'object') continue;
        let url = link.url || null;
        if (!url && link.lynx_url) {
            try {
                const parsed = new URL(link.lynx_url);
                url = parsed.searchParams.get('u');
            } catch {
                url = null;
            }
        }
        if (url) {
            links.push({
                title: link.title || null,
                url
            });
        }
    }

    return links;
}

function pick(text, pattern) {
    const found = text.match(pattern);
    return found ? found[1] : null;
}

async function stalkUser(input) {
    const clean = parseUsername(input);
    const profileUrl = `https://www.instagram.com/${encodeURIComponent(clean)}/`;
    const response = await fetch(profileUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9'
        },
        signal: AbortSignal.timeout(20000)
    });

    if (response.url && /\/(?:accounts\/login|challenge)\b/i.test(response.url)) {
        throw new Error('Akses diarahkan ke halaman login atau challenge Instagram');
    }
    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }

    const html = await response.text();
    const description = getMetaContent(html, 'og:description');
    const title = getMetaContent(html, 'og:title');
    const image = getMetaContent(html, 'og:image') || null;
    const stats = description.match(/^([\d.,]+\s*[KMB]?)\s+Followers?,\s+([\d.,]+\s*[KMB]?)\s+Following,\s+([\d.,]+\s*[KMB]?)\s+Posts?/i);

    const { xigUser, scope } = extractUserScope(html, clean);

    const followerRaw = xigUser && typeof xigUser.follower_count === 'number'
        ? xigUser.follower_count
        : (pick(scope, /"follower_count":(\d+)/) ?? pick(html, /"follower_count":(\d+)/));
    const followingRaw = xigUser && typeof xigUser.following_count === 'number'
        ? xigUser.following_count
        : (pick(scope, /"following_count":(\d+)/) ?? pick(html, /"following_count":(\d+)/));
    const postsRaw = xigUser && typeof xigUser.media_count === 'number'
        ? xigUser.media_count
        : (pick(scope, /"media_count":(\d+)/) ?? pick(html, /"media_count":(\d+)/));

    if (!stats && !xigUser && followerRaw === null) {
        throw new Error('Profil tidak ditemukan atau tidak publik');
    }

    const fullNameJson = xigUser && typeof xigUser.full_name === 'string'
        ? xigUser.full_name
        : decodeJsonString(pick(scope, /"full_name":"((?:[^"\\]|\\.)*)"/));
    const fallbackName = title ? title.replace(/\s*\(@[^)]+\).*$/, '').trim() : '';

    let bio = null;
    if (xigUser && typeof xigUser.biography === 'string') {
        bio = xigUser.biography;
    } else {
        const bioRaw = pick(scope, /"biography":"((?:[^"\\]|\\.)*)"/);
        bio = bioRaw !== null ? decodeJsonString(bioRaw) : null;
    }

    const rawLinks = xigUser && Array.isArray(xigUser.bio_links)
        ? xigUser.bio_links
        : (extractJsonKey(scope, 'bio_links', '[', ']') || extractJsonKey(html, 'bio_links', '[', ']') || []);

    const id = xigUser && (xigUser.pk || xigUser.id)
        ? String(xigUser.pk || xigUser.id)
        : (pick(scope, /"pk":"(\d+)"/) || pick(html, /"xig_user_by_username":\{"pk":"(\d+)"/));

    const verified = xigUser && typeof xigUser.is_verified === 'boolean'
        ? xigUser.is_verified
        : /"is_verified":true/.test(scope);
    const isPrivate = xigUser && typeof xigUser.is_private === 'boolean'
        ? xigUser.is_private
        : /"is_private":true/.test(scope);

    const profilePicture =
        (xigUser && xigUser.hd_profile_pic_url_info && xigUser.hd_profile_pic_url_info.url) ||
        (xigUser && xigUser.profile_pic_url_hd) ||
        (xigUser && xigUser.profile_pic_url) ||
        image ||
        null;

    return {
        id: id || null,
        username: (xigUser && xigUser.username) || clean,
        name: fullNameJson || fallbackName || null,
        bio,
        verified,
        isPrivate,
        followers: followerRaw !== null ? Number(followerRaw) : (stats ? stats[1].trim() : null),
        following: followingRaw !== null ? Number(followingRaw) : (stats ? stats[2].trim() : null),
        posts: postsRaw !== null ? Number(postsRaw) : (stats ? stats[3].trim() : null),
        links: parseBioLinks(rawLinks),
        profilePicture,
        url: profileUrl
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
        showHeader('INSTAGRAM STALKER');
        writeLog('INIT', 'Instagram Stalker initialized', '✓');
        console.log('');

        const target = await askInput('Username atau URL profil');

        console.log('');
        writeLog('INPUT', `Target: ${target || '-'}`, '◎');
        console.log('');

        writeLog('FETCH', 'Mengambil profil publik Instagram...', '◎');
        const result = await stalkUser(target);

        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', `@${result.username} (Followers: ${result.followers ?? '-'} | Posts: ${result.posts ?? '-'})`, '✓');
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

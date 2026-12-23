/*
 * Judul : TikTok Stalker
 * Base URL : https://www.tiktok.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper TikTok untuk mengambil informasi profil pengguna berdasarkan username atau URL profil. Mendukung ekstraksi User ID, username, nickname, bio, status verified, akun private, region, bahasa, jumlah followers, following, likes, video, teman, foto profil, serta tautan pada bio. Mengambil data profil publik langsung dari halaman TikTok tanpa memerlukan login secara langsung.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://www.tiktok.com/';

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

function parseUsername(input) {
    const raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Username atau URL profil TikTok wajib diisi');
    }

    let candidate = raw;
    if (/^https?:\/\//i.test(raw)) {
        let url;
        try {
            url = new URL(raw);
        } catch {
            throw new Error('URL profil TikTok tidak valid');
        }
        if (!/(^|\.)tiktok\.com$/i.test(url.hostname)) {
            throw new Error('URL harus berasal dari tiktok.com');
        }
        const parts = url.pathname.split('/').filter(Boolean);
        if (!parts.length || !parts[0].startsWith('@') || parts.length > 1) {
            throw new Error('URL harus berupa halaman profil TikTok');
        }
        candidate = parts[0].slice(1);
    } else {
        candidate = raw.replace(/^@+/, '').trim();
    }

    if (!candidate || !/^[A-Za-z0-9._]{1,30}$/.test(candidate)) {
        throw new Error('Format username TikTok tidak valid');
    }
    return candidate;
}

function toCount(primary, secondary) {
    const raw = primary !== undefined && primary !== null && primary !== ''
        ? primary
        : secondary;
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? num : 0;
}

function extractRehydrationData(html) {
    const match = html.match(/<script\b[^>]*\bid=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!match || !match[1]) {
        if (/captcha|secsdk-captcha|verify_check|tt-captcha/i.test(html)) {
            throw new Error('Terkena verifikasi atau captcha TikTok');
        }
        throw new Error('Data profil tidak ditemukan');
    }
    try {
        return JSON.parse(match[1]);
    } catch {
        throw new Error('Gagal membaca data JSON profil TikTok');
    }
}

async function stalkUser(input) {
    const clean = parseUsername(input);
    const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(clean)}`;

    const response = await fetch(profileUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9'
        },
        signal: AbortSignal.timeout(20000)
    });

    if (response.url && /\/(?:login|verify|captcha)\b/i.test(response.url)) {
        throw new Error('Akses diarahkan ke halaman login atau verifikasi TikTok');
    }
    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }

    const html = await response.text();
    const data = extractRehydrationData(html);
    const detail = data?.__DEFAULT_SCOPE__?.['webapp.user-detail'];

    if (!detail) {
        throw new Error('Data detail user tidak ditemukan');
    }

    const user = detail.userInfo?.user;
    if (!user) {
        if (detail.statusCode && detail.statusCode !== 0) {
            throw new Error(`User tidak ditemukan atau tidak tersedia (status ${detail.statusCode})`);
        }
        throw new Error('User tidak ditemukan');
    }

    const stats = detail.userInfo?.stats || {};
    const statsV2 = detail.userInfo?.statsV2 || {};
    const uniqueId = user.uniqueId || clean;

    return {
        id: user.id || null,
        username: uniqueId,
        nickname: user.nickname || '',
        bio: user.signature ?? '',
        verified: Boolean(user.verified),
        isPrivate: Boolean(user.privateAccount),
        region: user.region || null,
        language: user.language || null,
        followers: toCount(statsV2.followerCount, stats.followerCount),
        following: toCount(statsV2.followingCount, stats.followingCount),
        likes: toCount(statsV2.heartCount ?? statsV2.heart, stats.heartCount ?? stats.heart),
        videos: toCount(statsV2.videoCount, stats.videoCount),
        friends: toCount(statsV2.friendCount, stats.friendCount),
        avatar: user.avatarLarger || user.avatarMedium || user.avatarThumb || null,
        bioLink: user.bioLink?.link || null,
        url: `https://www.tiktok.com/@${encodeURIComponent(uniqueId)}`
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
        showHeader('TIKTOK STALKER');
        writeLog('INIT', 'TikTok Stalker initialized', '✓');
        console.log('');

        const target = await askInput('Username atau URL profil');

        console.log('');
        writeLog('INPUT', `Target: ${target || '-'}`, '◎');
        console.log('');

        writeLog('FETCH', 'Mengambil profil publik TikTok...', '◎');
        const result = await stalkUser(target);

        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', `@${result.username} (Followers: ${result.followers} | Likes: ${result.likes} | Videos: ${result.videos})`, '✓');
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

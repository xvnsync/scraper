/*
 * Judul : Roblox User Stalker
 * Base URL : https://www.roblox.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper Roblox untuk mengambil informasi lengkap akun berdasarkan username, User ID, atau URL profil. Mendukung ekstraksi username, display name, deskripsi, tanggal pembuatan akun, status banned, verified badge, avatar, jumlah teman, followers, following, daftar grup beserta role dan jumlah anggota, serta status kehadiran pengguna seperti Online, Offline, InGame, dan InStudio. Dilengkapi informasi lokasi terakhir dan waktu terakhir online jika tersedia.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://www.roblox.com/';
const PRESENCE_TYPES = {
    0: 'Offline',
    1: 'Online',
    2: 'InGame',
    3: 'InStudio'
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

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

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

async function fetchJson(url, options = {}) {
    const retries = 3;
    const headers = {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0',
        ...(options.headers || {})
    };
    let lastError;

    for (let attempt = 0; attempt < retries; attempt += 1) {
        try {
            const response = await fetch(url, {
                ...options,
                headers,
                signal: AbortSignal.timeout(20000)
            });

            if (response.ok) {
                return await response.json();
            }

            const err = new Error(`Request failed with HTTP ${response.status}`);
            err.statusCode = response.status;

            const shouldRetry = response.status === 429 || response.status >= 500;
            if (!shouldRetry) {
                err.noRetry = true;
                throw err;
            }

            lastError = err;
            if (attempt === retries - 1) {
                throw err;
            }
            await sleep(500 * (attempt + 1));
        } catch (error) {
            lastError = error;
            if (error.noRetry || attempt === retries - 1) {
                throw error;
            }
            await sleep(500 * (attempt + 1));
        }
    }

    throw lastError;
}

function parseUserInput(input) {
    const raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Username, User ID, atau URL profil wajib diisi');
    }

    if (/^https?:\/\//i.test(raw)) {
        let url;
        try {
            url = new URL(raw);
        } catch {
            throw new Error('URL profil Roblox tidak valid');
        }
        if (!/(^|\.)roblox\.com$/i.test(url.hostname)) {
            throw new Error('URL harus berasal dari roblox.com');
        }
        const match = url.pathname.match(/\/users\/(\d+)/i);
        if (!match) {
            throw new Error('ID user tidak ditemukan pada URL profil Roblox');
        }
        return { kind: 'id', value: Number(match[1]) };
    }

    if (raw.startsWith('@')) {
        const clean = raw.slice(1).trim();
        if (!clean) {
            throw new Error('Username wajib diisi');
        }
        return { kind: 'username', value: clean };
    }

    if (/^\d+$/.test(raw)) {
        return { kind: 'id-or-username', value: raw };
    }

    return { kind: 'username', value: raw };
}

async function resolveProfileByUsername(username) {
    const lookup = await fetchJson('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            usernames: [username],
            excludeBannedUsers: false
        })
    });

    const found = Array.isArray(lookup?.data) ? lookup.data[0] : null;
    if (!found || !found.id) {
        throw new Error('User tidak ditemukan');
    }

    const profile = await fetchJson(`https://users.roblox.com/v1/users/${found.id}`);
    return {
        id: found.id,
        profile,
        verified: Boolean(profile.hasVerifiedBadge ?? found.hasVerifiedBadge)
    };
}

async function resolveUser(input) {
    const parsed = parseUserInput(input);

    if (parsed.kind === 'id') {
        const profile = await fetchJson(`https://users.roblox.com/v1/users/${parsed.value}`);
        return {
            id: profile.id || parsed.value,
            profile,
            verified: Boolean(profile.hasVerifiedBadge)
        };
    }

    if (parsed.kind === 'id-or-username') {
        try {
            const numericId = Number(parsed.value);
            const profile = await fetchJson(`https://users.roblox.com/v1/users/${numericId}`);
            return {
                id: profile.id || numericId,
                profile,
                verified: Boolean(profile.hasVerifiedBadge)
            };
        } catch (error) {
            if (error.statusCode === 404 || error.statusCode === 400) {
                return resolveProfileByUsername(parsed.value);
            }
            throw error;
        }
    }

    return resolveProfileByUsername(parsed.value);
}

async function stalkUser(input) {
    const { id, profile, verified } = await resolveUser(input);

    const [avatar, friends, followers, following, groups, presence] = await Promise.all([
        fetchJson(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${id}&size=420x420&format=Png&isCircular=false`).catch(() => null),
        fetchJson(`https://friends.roblox.com/v1/users/${id}/friends/count`).catch(() => null),
        fetchJson(`https://friends.roblox.com/v1/users/${id}/followers/count`).catch(() => null),
        fetchJson(`https://friends.roblox.com/v1/users/${id}/followings/count`).catch(() => null),
        fetchJson(`https://groups.roblox.com/v2/users/${id}/groups/roles`).catch(() => null),
        fetchJson('https://presence.roblox.com/v1/presence/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userIds: [id] })
        }).catch(() => null)
    ]);

    const presenceData = Array.isArray(presence?.userPresences)
        ? (presence.userPresences[0] || {})
        : {};
    const groupList = Array.isArray(groups?.data)
        ? groups.data
            .filter(item => item && item.group && item.role)
            .map(item => ({
                name: item.group.name || '',
                role: item.role.name || '',
                members: item.group.memberCount ?? 0
            }))
        : [];
    const presenceType = presenceData.userPresenceType ?? null;

    return {
        id,
        username: profile.name || '',
        displayName: profile.displayName || '',
        description: profile.description ?? '',
        created: profile.created || null,
        isBanned: Boolean(profile.isBanned),
        verified,
        avatar: Array.isArray(avatar?.data) && avatar.data[0] ? (avatar.data[0].imageUrl || null) : null,
        friends: friends?.count ?? null,
        followers: followers?.count ?? null,
        following: following?.count ?? null,
        groups: groupList,
        presence: {
            type: presenceType,
            status: PRESENCE_TYPES[presenceType] || null,
            lastLocation: presenceData.lastLocation || null,
            lastOnline: presenceData.lastOnline || null
        },
        url: `https://www.roblox.com/users/${id}/profile`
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
        showHeader('ROBLOX STALKER');
        writeLog('INIT', 'Roblox Stalker initialized', '✓');
        console.log('');

        const target = await askInput('Username / User ID / URL');

        console.log('');
        writeLog('INPUT', `Target: ${target || '-'}`, '◎');
        console.log('');

        writeLog('FETCH', 'Mengambil profil & data akun Roblox...', '◎');
        const result = await stalkUser(target);

        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', `User: ${result.username} (ID: ${result.id} | ${result.groups.length} group)`, '✓');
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

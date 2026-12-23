/*
 * Judul : SoundCloud Scraper
 * Base URL : https://soundcloud.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper SoundCloud untuk mencari track, user, dan album, serta mengambil detail profil pengguna, informasi track, playlist, dan album beserta daftar lagunya. Mendukung pengambilan stream URL, link download untuk track yang diizinkan, charts berdasarkan genre, serta daftar genre musik yang tersedia. Menampilkan informasi seperti judul, artis, durasi, genre, jumlah pemutaran, likes, artwork, dan URL SoundCloud.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://soundcloud.com/';
const API_BASE = 'https://api-v2.soundcloud.com';
const GENRES = [
    'all-music',
    'electronic',
    'hip-hop',
    'pop',
    'rock',
    'jazz',
    'classical',
    'lofi',
    'ambient',
    'dance',
    'metal',
    'folk',
    'reggae',
    'latin',
    'country'
];

const SCRAPER_MENU = {
    '1': 'Search Track',
    '2': 'Search User',
    '3': 'Search Album',
    '4': 'Stalker',
    '5': 'Track Detail',
    '6': 'Playlist',
    '7': 'Stream',
    '8': 'Download',
    '9': 'Charts',
    '10': 'Genres'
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

let cachedClientId = null;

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

function parseLimit(raw, fallback = 10, max = 50) {
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return fallback;
    return Math.min(Math.floor(num), max);
}

function validateSoundCloudUrl(input) {
    let url;
    try {
        url = new URL(String(input || '').trim());
    } catch {
        throw new Error('URL SoundCloud tidak valid');
    }
    if (!/(^|\.)soundcloud\.com$/i.test(url.hostname)) {
        throw new Error('URL harus berasal dari soundcloud.com');
    }
    return url.href;
}

async function getClientId() {
    if (cachedClientId) return cachedClientId;

    const homeRes = await fetch(SOURCE, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(20000)
    });
    if (!homeRes.ok) {
        throw new Error(`Gagal membuka SoundCloud (HTTP ${homeRes.status})`);
    }

    const html = await homeRes.text();
    const scripts = [...html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)]
        .map(m => m[1])
        .reverse();

    for (const scriptUrl of scripts) {
        try {
            const scriptRes = await fetch(scriptUrl, {
                headers: { 'User-Agent': 'Mozilla/5.0' },
                signal: AbortSignal.timeout(15000)
            });
            if (!scriptRes.ok) continue;

            const text = await scriptRes.text();
            const match = text.match(/client_id\s*[:=]\s*["']([A-Za-z0-9]{20,})["']/);
            if (match) {
                cachedClientId = match[1];
                return cachedClientId;
            }
        } catch {
            continue;
        }
    }

    throw new Error('client_id SoundCloud tidak ditemukan');
}

async function api(endpoint, params = {}, retried = false) {
    const clientId = await getClientId();
    const url = new URL(`${API_BASE}${endpoint}`);

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
            url.searchParams.set(key, String(value));
        }
    }
    url.searchParams.set('client_id', clientId);

    const response = await fetch(url, {
        headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0'
        },
        signal: AbortSignal.timeout(20000)
    });

    if (response.status === 401 && !retried) {
        cachedClientId = null;
        return api(endpoint, params, true);
    }

    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }

    return response.json();
}

function formatTrack(track) {
    return {
        id: track.id || null,
        title: track.title || '',
        artist: track.user ? track.user.username : null,
        duration: track.duration || 0,
        genre: track.genre || null,
        plays: track.playback_count ?? 0,
        likes: track.likes_count ?? 0,
        artwork: track.artwork_url || null,
        url: track.permalink_url || null,
        downloadable: Boolean(track.downloadable),
        streamable: Boolean(track.streamable)
    };
}

function formatUser(user) {
    return {
        id: user.id || null,
        username: user.username || '',
        fullName: user.full_name || '',
        avatar: user.avatar_url || null,
        followers: user.followers_count ?? 0,
        following: user.followings_count ?? 0,
        tracks: user.track_count ?? 0,
        playlists: user.playlist_count ?? 0,
        city: user.city || null,
        country: user.country_code || null,
        verified: Boolean(user.verified),
        url: user.permalink_url || null
    };
}

function formatPlaylist(playlist, hydratedTracks = null) {
    const rawTracks = hydratedTracks || (Array.isArray(playlist.tracks) ? playlist.tracks : []);
    return {
        id: playlist.id || null,
        title: playlist.title || '',
        artist: playlist.user ? playlist.user.username : null,
        isAlbum: Boolean(playlist.is_album),
        trackCount: playlist.track_count ?? rawTracks.length,
        duration: playlist.duration || 0,
        artwork: playlist.artwork_url || null,
        url: playlist.permalink_url || null,
        tracks: rawTracks.filter(t => t && t.title).map(formatTrack)
    };
}

async function hydratePlaylistTracks(rawTracks) {
    if (!Array.isArray(rawTracks) || !rawTracks.length) return [];

    const missingIds = rawTracks
        .filter(t => t && t.id && !t.title)
        .map(t => t.id);

    if (!missingIds.length) return rawTracks;

    const fetchedMap = new Map();
    for (let i = 0; i < missingIds.length; i += 50) {
        const chunk = missingIds.slice(i, i + 50);
        try {
            const list = await api('/tracks', { ids: chunk.join(',') });
            if (Array.isArray(list)) {
                for (const item of list) {
                    if (item && item.id) {
                        fetchedMap.set(item.id, item);
                    }
                }
            }
        } catch {
            continue;
        }
    }

    return rawTracks.map(t => (t && !t.title && fetchedMap.has(t.id) ? fetchedMap.get(t.id) : t));
}

async function resolveUrl(input) {
    const validUrl = validateSoundCloudUrl(input);
    return api('/resolve', { url: validUrl });
}

async function searchMusic(query, type = 'tracks', limit = 10) {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) {
        throw new Error('Query wajib diisi');
    }

    const allowed = new Set(['tracks', 'users', 'playlists', 'albums']);
    if (!allowed.has(type)) {
        throw new Error('Type pencarian tidak valid');
    }

    const data = await api(`/search/${type}`, { q: cleanQuery, limit });
    const collection = Array.isArray(data.collection) ? data.collection : [];
    const formatter = type === 'users'
        ? formatUser
        : type === 'tracks'
            ? formatTrack
            : item => formatPlaylist(item);

    return {
        query: cleanQuery,
        type,
        total: data.total_results ?? collection.length,
        items: collection.map(formatter)
    };
}

async function stalkUser(input, limit = 10) {
    const raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Username atau URL user wajib diisi');
    }

    const targetUrl = /^https?:\/\//i.test(raw)
        ? validateSoundCloudUrl(raw)
        : `https://soundcloud.com/${raw.replace(/^@/, '')}`;

    const user = await resolveUrl(targetUrl);
    if (!user || user.kind !== 'user' || !user.id) {
        throw new Error('User SoundCloud tidak ditemukan');
    }

    const tracksRes = await api(`/users/${user.id}/tracks`, { limit });
    const trackList = Array.isArray(tracksRes.collection) ? tracksRes.collection : [];

    return {
        ...formatUser(user),
        topTracks: trackList.filter(t => t && t.title).map(formatTrack)
    };
}

async function getTrack(url) {
    const data = await resolveUrl(url);
    if (!data || data.kind !== 'track') {
        throw new Error('URL tersebut bukan halaman track SoundCloud');
    }
    return formatTrack(data);
}

async function getPlaylist(url) {
    const data = await resolveUrl(url);
    if (!data || data.kind !== 'playlist') {
        throw new Error('URL tersebut bukan halaman playlist/album SoundCloud');
    }
    const hydrated = await hydratePlaylistTracks(data.tracks);
    return formatPlaylist(data, hydrated);
}

async function getStream(url) {
    const data = await resolveUrl(url);
    if (!data || data.kind !== 'track') {
        throw new Error('URL tersebut bukan halaman track SoundCloud');
    }

    const transcodings = data.media && Array.isArray(data.media.transcodings)
        ? data.media.transcodings
        : [];
    const selected = transcodings.find(t => t.format && t.format.protocol === 'progressive') || transcodings[0];

    if (!selected || !selected.url) {
        throw new Error('Stream tidak tersedia untuk track ini');
    }

    const clientId = await getClientId();
    const streamReqUrl = new URL(selected.url);
    streamReqUrl.searchParams.set('client_id', clientId);
    if (data.track_authorization) {
        streamReqUrl.searchParams.set('track_authorization', data.track_authorization);
    }

    const response = await fetch(streamReqUrl, {
        headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0'
        },
        signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) {
        throw new Error(`Gagal mengambil stream URL (HTTP ${response.status})`);
    }

    const json = await response.json();
    if (!json || !json.url) {
        throw new Error('Stream URL kosong');
    }

    return {
        title: data.title || '',
        artist: data.user ? data.user.username : null,
        duration: data.duration || 0,
        protocol: selected.format ? selected.format.protocol : null,
        mimeType: selected.format ? selected.format.mime_type : null,
        downloadable: Boolean(data.downloadable),
        streamUrl: json.url
    };
}

async function getDownload(url) {
    const data = await resolveUrl(url);
    if (!data || data.kind !== 'track') {
        throw new Error('URL tersebut bukan halaman track SoundCloud');
    }
    if (!data.downloadable) {
        throw new Error('Track ini tidak diizinkan untuk didownload oleh artist-nya');
    }

    const clientId = await getClientId();
    const dlReqUrl = new URL(`${API_BASE}/tracks/${data.id}/download`);
    dlReqUrl.searchParams.set('client_id', clientId);

    const response = await fetch(dlReqUrl, {
        headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0'
        },
        signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) {
        throw new Error(`Gagal mengambil link download (HTTP ${response.status})`);
    }

    const text = await response.text();
    let json = {};
    if (text) {
        try {
            json = JSON.parse(text);
        } catch {
            throw new Error('Respons download bukan JSON yang valid');
        }
    }

    const downloadUrl = json.redirectUri || json.url;
    if (!downloadUrl) {
        throw new Error('Link download tidak tersedia untuk track ini');
    }

    return {
        title: data.title || '',
        artist: data.user ? data.user.username : null,
        downloadUrl
    };
}

async function getCharts(genreInput = 'all-music', limit = 10) {
    const genre = String(genreInput || 'all-music').trim().toLowerCase();

    try {
        const chartGenre = genre.startsWith('soundcloud:genres:')
            ? genre
            : `soundcloud:genres:${genre}`;
        const data = await api('/charts', {
            kind: 'top',
            genre: chartGenre,
            limit
        });
        const items = Array.isArray(data.collection)
            ? data.collection.map(entry => entry && entry.track ? entry.track : entry).filter(t => t && t.title)
            : [];

        if (items.length) {
            return {
                genre,
                sourceMode: 'charts',
                total: items.length,
                items: items.map(formatTrack)
            };
        }
    } catch {
    }

    const fallbackData = await api('/search/tracks', {
        q: genre,
        limit,
        'filter.genre_or_tag': genre
    });
    const fallbackItems = Array.isArray(fallbackData.collection)
        ? fallbackData.collection.filter(t => t && t.title)
        : [];

    return {
        genre,
        sourceMode: 'search-fallback',
        total: fallbackItems.length,
        items: fallbackItems.map(formatTrack)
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
        showHeader('SOUNDCLOUD');
        writeLog('INIT', 'SoundCloud Scraper initialized', '✓');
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
        const selectedRaw = await askInput('Select Menu (1-10, Enter: 1)');
        const selectedKey = selectedRaw ? selectedRaw.replace(/^0+(?=\d)/, '') : '1';
        const chosenMenu = SCRAPER_MENU[selectedKey];

        if (!chosenMenu) {
            throw new Error('Pilihan menu tidak tersedia. Pilih nomor 1 sampai 10.');
        }

        let result;
        let summary = '';

        if (selectedKey === '1') {
            const query = await askInput('Keyword track');
            const limit = parseLimit(await askInput('Limit (1-50, Enter: 10)'), 10, 50);

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Query: ${query || '-'} | Limit: ${limit}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mencari track di SoundCloud...', '◎');
            result = await searchMusic(query, 'tracks', limit);
            summary = `Ditemukan ${result.items.length} track`;
        } else if (selectedKey === '2') {
            const query = await askInput('Keyword user');
            const limit = parseLimit(await askInput('Limit (1-50, Enter: 10)'), 10, 50);

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Query: ${query || '-'} | Limit: ${limit}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mencari user di SoundCloud...', '◎');
            result = await searchMusic(query, 'users', limit);
            summary = `Ditemukan ${result.items.length} user`;
        } else if (selectedKey === '3') {
            const query = await askInput('Keyword album');
            const limit = parseLimit(await askInput('Limit (1-50, Enter: 10)'), 10, 50);

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Query: ${query || '-'} | Limit: ${limit}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mencari album di SoundCloud...', '◎');
            result = await searchMusic(query, 'albums', limit);
            summary = `Ditemukan ${result.items.length} album`;
        } else if (selectedKey === '4') {
            const username = await askInput('Username atau URL user');
            const limit = parseLimit(await askInput('Limit track (1-50, Enter: 10)'), 10, 50);

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${username || '-'} | Limit: ${limit}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil profil & top tracks user...', '◎');
            result = await stalkUser(username, limit);
            summary = `User: ${result.username} (${result.topTracks.length} track)`;
        } else if (selectedKey === '5') {
            const url = await askInput('URL track SoundCloud');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${url || '-'}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil detail track...', '◎');
            result = await getTrack(url);
            summary = `Track: ${result.title} - ${result.artist || '-'}`;
        } else if (selectedKey === '6') {
            const url = await askInput('URL playlist / album SoundCloud');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${url || '-'}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil detail playlist / album...', '◎');
            result = await getPlaylist(url);
            summary = `${result.isAlbum ? 'Album' : 'Playlist'}: ${result.title} (${result.tracks.length} track)`;
        } else if (selectedKey === '7') {
            const url = await askInput('URL track SoundCloud');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${url || '-'}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil stream URL...', '◎');
            result = await getStream(url);
            summary = `Stream: ${result.title} (${result.protocol || 'unknown'})`;
        } else if (selectedKey === '8') {
            const url = await askInput('URL track SoundCloud');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${url || '-'}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil link download...', '◎');
            result = await getDownload(url);
            summary = `Download ready: ${result.title}`;
        } else if (selectedKey === '9') {
            const genreInput = await askInput('Genre (Enter: all-music)');
            const limit = parseLimit(await askInput('Limit (1-50, Enter: 10)'), 10, 50);

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Genre: ${genreInput || 'all-music'} | Limit: ${limit}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil charts SoundCloud...', '◎');
            result = await getCharts(genreInput || 'all-music', limit);
            summary = `Ditemukan ${result.total} track (${result.sourceMode})`;
        } else {
            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            console.log('');

            result = GENRES;
            summary = `${result.length} genre tersedia`;
        }

        const elapsed = Date.now() - startedAt;

        writeLog('PARSE', summary, '✓');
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

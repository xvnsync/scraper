/*
 * Judul : Apple Music Scraper
 * Base URL : https://music.apple.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper Apple Music untuk mencari lagu, album, dan artis berdasarkan keyword. Mendukung pengambilan detail track, informasi album beserta daftar lagu, profil artis, album, top songs, serta lirik lagu. Menampilkan informasi seperti judul, artis, genre, tanggal rilis, durasi, artwork, preview audio, dan URL Apple Music. Dilengkapi pencarian lirik tersinkronisasi maupun lirik teks melalui LRCLIB.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://music.apple.com/';
const SEARCH_URL = 'https://itunes.apple.com/search';
const LOOKUP_URL = 'https://itunes.apple.com/lookup';
const LYRICS_URL = 'https://lrclib.net/api/search';

const SCRAPER_MENU = {
    '1': 'Search',
    '2': 'Detail',
    '3': 'Track ',
    '4': 'Album',
    '5': 'Artist',
    '6': 'Lyrics'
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

function artwork(url) {
    if (!url) return null;
    const text = String(url);
    if (/\d+x\d+bb/i.test(text)) {
        return text.replace(/\d+x\d+bb/i, '600x600bb');
    }
    return text.replace('100x100', '600x600');
}

function extractNumericId(raw) {
    const cleaned = String(raw || '').trim().replace(/^id/i, '');
    if (!/^\d+$/.test(cleaned)) return null;
    const numericId = Number(cleaned);
    if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;
    return numericId;
}

function normalizeCountry(country, fallback = 'ID') {
    const cleaned = String(country || fallback).trim().toUpperCase();
    return /^[A-Z]{2}$/.test(cleaned) ? cleaned : fallback;
}

function mapSong(item) {
    return {
        type: 'song',
        id: item.trackId || null,
        title: item.trackName || '',
        artist: item.artistName || '',
        artistId: item.artistId || null,
        album: item.collectionName || '',
        albumId: item.collectionId || null,
        genre: item.primaryGenreName || '',
        releaseDate: item.releaseDate || null,
        durationMs: item.trackTimeMillis || 0,
        trackNumber: item.trackNumber || null,
        discNumber: item.discNumber || null,
        explicit: item.trackExplicitness === 'explicit',
        artwork: artwork(item.artworkUrl100),
        previewUrl: item.previewUrl || null,
        url: item.trackViewUrl || null,
        artistUrl: item.artistViewUrl || null,
        albumUrl: item.collectionViewUrl || null
    };
}

function mapAlbum(item) {
    return {
        type: 'album',
        id: item.collectionId || null,
        title: item.collectionName || '',
        artist: item.artistName || '',
        artistId: item.artistId || null,
        genre: item.primaryGenreName || '',
        releaseDate: item.releaseDate || null,
        trackCount: item.trackCount || 0,
        explicit: item.collectionExplicitness === 'explicit',
        artwork: artwork(item.artworkUrl100),
        url: item.collectionViewUrl || null,
        artistUrl: item.artistViewUrl || null
    };
}

function mapArtist(item) {
    return {
        type: 'artist',
        id: item.artistId || null,
        name: item.artistName || '',
        genre: item.primaryGenreName || '',
        url: item.artistViewUrl || null
    };
}

function mapItem(item) {
    if (!item || typeof item !== 'object') return null;
    if (item.wrapperType === 'track') {
        if (item.kind && item.kind !== 'song') return null;
        return mapSong(item);
    }
    if (item.wrapperType === 'collection') {
        return mapAlbum(item);
    }
    if (item.wrapperType === 'artist') {
        return mapArtist(item);
    }
    return null;
}

async function requestJson(url, timeout = 20000) {
    const response = await fetch(String(url), {
        headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0'
        },
        signal: AbortSignal.timeout(timeout)
    });
    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }
    return response.json();
}

async function searchMusic(query, options = {}) {
    if (!query || !String(query).trim()) {
        throw new Error('Query wajib diisi');
    }

    const type = String(options.type || 'song').trim().toLowerCase();
    const entities = {
        song: 'song',
        track: 'song',
        album: 'album',
        artist: 'musicArtist',
        all: 'song,album,musicArtist'
    };
    if (!entities[type]) {
        throw new Error('Type harus song, album, artist, atau all');
    }

    const rawLimit = Number(options.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.floor(rawLimit), 50)
        : 10;
    const country = normalizeCountry(options.country, 'ID');

    const url = new URL(SEARCH_URL);
    url.searchParams.set('term', String(query).trim());
    url.searchParams.set('media', 'music');
    url.searchParams.set('entity', entities[type]);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('country', country);

    const json = await requestJson(url, options.timeout);
    const items = Array.isArray(json.results)
        ? json.results.map(mapItem).filter(Boolean)
        : [];

    return {
        query: String(query).trim(),
        type,
        country,
        total: items.length,
        items
    };
}

async function lookup(id, entity, options = {}) {
    const numericId = extractNumericId(id);
    if (!numericId) {
        throw new Error('ID tidak valid');
    }

    const url = new URL(LOOKUP_URL);
    url.searchParams.set('id', String(numericId));
    url.searchParams.set('country', normalizeCountry(options.country, 'ID'));
    if (entity) {
        url.searchParams.set('entity', entity);
    }
    if (options.limit !== undefined && options.limit !== null && options.limit !== '') {
        const parsedLimit = Number(options.limit);
        if (Number.isFinite(parsedLimit) && parsedLimit > 0) {
            url.searchParams.set('limit', String(Math.min(Math.floor(parsedLimit), 200)));
        }
    }

    const json = await requestJson(url, options.timeout);
    if (!Array.isArray(json.results) || !json.results.length) {
        throw new Error('Data tidak ditemukan');
    }
    return json.results;
}

async function getTrack(id, options = {}) {
    const results = await lookup(id, null, options);
    const song = results.find(item => item.wrapperType === 'track');
    if (!song) {
        throw new Error('Track tidak ditemukan');
    }
    return mapSong(song);
}

async function getAlbum(id, options = {}) {
    const results = await lookup(id, 'song', options);
    const album = results.find(item => item.wrapperType === 'collection');
    if (!album) {
        throw new Error('Album tidak ditemukan');
    }
    return {
        ...mapAlbum(album),
        tracks: results.filter(item => item.wrapperType === 'track').map(mapSong)
    };
}

async function getArtist(id, options = {}) {
    const [albums, songs] = await Promise.all([
        lookup(id, 'album', options),
        lookup(id, 'song', { ...options, limit: options.songLimit || 25 })
    ]);
    const artist = albums.find(item => item.wrapperType === 'artist');
    if (!artist) {
        throw new Error('Artist tidak ditemukan');
    }
    return {
        ...mapArtist(artist),
        albums: albums.filter(item => item.wrapperType === 'collection').map(mapAlbum),
        topSongs: songs.filter(item => item.wrapperType === 'track').map(mapSong)
    };
}

function parseAppleMusicUrl(input) {
    let url;
    try {
        url = new URL(String(input || '').trim());
    } catch {
        throw new Error('URL Apple Music tidak valid');
    }

    if (!/(^|\.)music\.apple\.com$/i.test(url.hostname)) {
        throw new Error('URL harus berasal dari music.apple.com');
    }

    const parts = url.pathname.split('/').filter(Boolean);
    const country = parts.length > 0 && /^[a-z]{2}$/i.test(parts[0])
        ? parts[0].toUpperCase()
        : null;

    const trackParam = url.searchParams.get('i');
    if (trackParam) {
        const trackId = extractNumericId(trackParam);
        if (!trackId) {
            throw new Error('ID track pada URL tidak valid');
        }
        return { type: 'song', id: trackId, country };
    }

    if (parts.includes('playlist')) {
        throw new Error('URL playlist Apple Music belum didukung oleh iTunes Lookup API');
    }

    let type = null;
    if (parts.includes('album')) {
        type = 'album';
    } else if (parts.includes('artist')) {
        type = 'artist';
    } else if (parts.includes('song')) {
        type = 'song';
    }
    if (!type) {
        throw new Error('URL Apple Music tidak dikenali');
    }

    let id = null;
    for (let i = parts.length - 1; i >= 0; i -= 1) {
        if (/^(?:id)?\d+$/i.test(parts[i])) {
            id = extractNumericId(parts[i]);
            break;
        }
    }
    if (!id) {
        throw new Error('ID pada URL Apple Music tidak ditemukan');
    }

    return { type, id, country };
}

async function fetchLyrics(params, timeout) {
    const url = new URL(LYRICS_URL);
    for (const [key, value] of Object.entries(params)) {
        if (value) {
            url.searchParams.set(key, value);
        }
    }
    const json = await requestJson(url, timeout);
    return Array.isArray(json) ? json : [];
}

async function getLyrics(query, options = {}) {
    const raw = String(query || '').trim();
    if (!raw) {
        throw new Error('Judul lagu wajib diisi');
    }

    const parts = raw.split(/\s+[-–—]\s+/).map(part => part.trim()).filter(Boolean);
    let title = raw;
    let artist = '';
    let candidates = [];

    if (parts.length >= 2) {
        const first = parts[0];
        const second = parts.slice(1).join(' - ');
        title = first;
        artist = second;

        candidates = await fetchLyrics({ track_name: first, artist_name: second }, options.timeout);
        if (!candidates.length) {
            candidates = await fetchLyrics({ track_name: second, artist_name: first }, options.timeout);
        }
        if (!candidates.length) {
            candidates = await fetchLyrics({ q: raw }, options.timeout);
        }
    } else {
        candidates = await fetchLyrics({ q: raw }, options.timeout);
    }

    const item =
        candidates.find(entry => entry && entry.syncedLyrics) ||
        candidates.find(entry => entry && entry.plainLyrics) ||
        candidates[0] ||
        null;

    if (!item) {
        throw new Error('Lyrics tidak ditemukan');
    }

    return {
        id: item.id || null,
        title: item.trackName || title,
        artist: item.artistName || artist,
        album: item.albumName || '',
        duration: item.duration || 0,
        instrumental: Boolean(item.instrumental),
        plainLyrics: item.plainLyrics || '',
        syncedLyrics: item.syncedLyrics || ''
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
        showHeader('APPLE MUSIC');
        writeLog('INIT', 'Apple Music Scraper initialized', '✓');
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
        const selectedRaw = await askInput('Select Menu (1-6, Enter: 1)');
        const selectedKey = selectedRaw ? selectedRaw.replace(/^0+(?=\d)/, '') : '1';
        const chosenMenu = SCRAPER_MENU[selectedKey];

        if (!chosenMenu) {
            throw new Error('Pilihan menu tidak tersedia. Pilih nomor 1 sampai 6.');
        }

        let result;
        let summary = '';

        if (selectedKey === '1') {
            const query = await askInput('Keyword pencarian');
            const typeInput = await askInput('Type (song/album/artist/all, Enter: song)');
            const limitInput = await askInput('Limit (1-50, Enter: 10)');
            const countryInput = await askInput('Country (Enter: ID)');

            const type = String(typeInput || 'song').trim().toLowerCase();
            const country = normalizeCountry(countryInput, 'ID');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Query: ${query || '-'} | Type: ${type} | Limit: ${limitInput || '10'} | Country: ${country}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil data dari iTunes Search API...', '◎');
            result = await searchMusic(query, {
                type,
                limit: limitInput || 10,
                country
            });
            summary = `Ditemukan ${result.total} item (${result.type}, ${result.country})`;
        } else if (selectedKey === '2') {
            const urlInput = await askInput('URL Apple Music');
            const countryInput = await askInput('Override Country (Enter: ikut URL/ID)');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${urlInput || '-'}`, '◎');
            console.log('');

            const parsed = parseAppleMusicUrl(urlInput);
            const opts = { country: countryInput || parsed.country || 'ID' };

            writeLog('FETCH', 'Mengambil detail dari iTunes Lookup API...', '◎');
            if (parsed.type === 'song') {
                result = await getTrack(parsed.id, opts);
                summary = `Track: ${result.title} - ${result.artist}`;
            } else if (parsed.type === 'album') {
                result = await getAlbum(parsed.id, opts);
                summary = `Album: ${result.title} (${result.tracks.length} track)`;
            } else {
                result = await getArtist(parsed.id, opts);
                summary = `Artist: ${result.name} (${result.albums.length} album | ${result.topSongs.length} song)`;
            }
        } else if (selectedKey === '3') {
            const idInput = await askInput('Track ID');
            const countryInput = await askInput('Country (Enter: ID)');
            const country = normalizeCountry(countryInput, 'ID');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Track ID: ${idInput || '-'} | Country: ${country}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil detail track...', '◎');
            result = await getTrack(idInput, { country });
            summary = `Track: ${result.title} - ${result.artist}`;
        } else if (selectedKey === '4') {
            const idInput = await askInput('Album ID');
            const countryInput = await askInput('Country (Enter: ID)');
            const country = normalizeCountry(countryInput, 'ID');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Album ID: ${idInput || '-'} | Country: ${country}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil detail album & daftar track...', '◎');
            result = await getAlbum(idInput, { country });
            summary = `Album: ${result.title} (${result.tracks.length} track)`;
        } else if (selectedKey === '5') {
            const idInput = await askInput('Artist ID');
            const songLimitInput = await askInput('Song Limit (1-200, Enter: 25)');
            const countryInput = await askInput('Country (Enter: ID)');
            const country = normalizeCountry(countryInput, 'ID');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Artist ID: ${idInput || '-'} | Song Limit: ${songLimitInput || '25'} | Country: ${country}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mengambil detail artist, album & top songs...', '◎');
            result = await getArtist(idInput, {
                songLimit: songLimitInput || 25,
                country
            });
            summary = `Artist: ${result.name} (${result.albums.length} album | ${result.topSongs.length} song)`;
        } else {
            const lyricsInput = await askInput('Judul - Artis atau judul lagu');

            console.log('');
            writeLog('INPUT', `Menu: [${selectedKey}] ${chosenMenu}`, '◎');
            writeLog('INPUT', `Target: ${lyricsInput || '-'}`, '◎');
            console.log('');

            writeLog('FETCH', 'Mencari lirik di LRCLIB...', '◎');
            result = await getLyrics(lyricsInput);

            const mode = result.syncedLyrics ? 'synced' : (result.plainLyrics ? 'plain' : 'instrumental');
            summary = `Lyrics: ${result.title} - ${result.artist} (${mode})`;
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

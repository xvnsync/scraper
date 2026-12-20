/*
 * Judul : Spotify Play Scraper & Downloader
 * Base URL : https://spotubedl.com/ | https://spotsaver.net/ | https://lrclib.net/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper all-in-one Spotify untuk mencari lagu, album, artis, dan playlist melalui SpotubeDL serta mengambil metadata detail lengkap beserta daftar track dari Spotify Embed. Dilengkapi fitur pencarian lirik plain & synced melalui LRCLIB, serta downloader MP3 320kbps melalui SpotSaver dengan opsi simpan langsung ke folder lokal dan mode Play terpadu (metadata + download link + lirik).
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

cat << 'EOF' > spotifyplay.js
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://open.spotify.com/';
const SPOTUBEDL_BASE = 'https://spotubedl.com';
const SPOTUBEDL_UA = 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36';
const SPOTSAVER_BASE = 'https://spotsaver.net';
const DOWNLOAD_DIR = path.join(process.cwd(), 'downloads');
const VALID_TYPES = ['track', 'album', 'artist', 'playlist'];

const MAIN_MENU = {
    '1': 'Play',
    '2': 'Search',
    '3': 'Detail',
    '4': 'Lyrics',
    '5': 'Downloader',
    '6': 'Artist',
    '7': 'Album',
    '8': 'Playlist'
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
    SCRAPE: UI.yellow,
    PARSE: UI.purple,
    DL: UI.cyan,
    RESULT: UI.green,
    ERROR: UI.red
};

const textEncoder = new TextEncoder();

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

function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatClock(sec) {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function sanitizeFilename(text) {
    return String(text || 'track')
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80) || 'track';
}

function splitQueryTitleArtist(raw) {
    const text = String(raw || '').trim();
    const match = text.match(/^(.+?)\s+[-–—]\s+(.+)$/);

    if (!match) {
        return { title: text, artist: '' };
    }

    return {
        title: match[1].trim(),
        artist: match[2].trim()
    };
}

function parseDurationToSeconds(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') {
        return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
    }

    const text = String(value).trim();
    if (/^\d+(?:\.\d+)?$/.test(text)) {
        return Math.round(Number(text));
    }

    if (text.includes(':')) {
        const parts = text.split(':').map(Number);
        if (parts.length >= 2 && parts.length <= 3 && parts.every(n => Number.isFinite(n))) {
            return Math.round(parts.reduce((acc, n) => acc * 60 + n, 0));
        }
    }

    return null;
}

function parseReleaseDate(raw) {
    if (!raw) return null;
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        return trimmed ? trimmed.slice(0, 10) : null;
    }
    if (typeof raw === 'object' && typeof raw.isoString === 'string' && raw.isoString.trim()) {
        return raw.isoString.trim().slice(0, 10);
    }
    return null;
}

function loadCloudflareHelper() {
    try {
        const mod = require('./cloudflare.cjs');
        return mod && typeof mod.bypassCloudflare === 'function' ? mod : null;
    } catch {
        return null;
    }
}

function success(result) {
    return {
        creator: CREATOR,
        status: true,
        result
    };
}

function failure(error) {
    return {
        creator: CREATOR,
        status: false,
        message: error && error.name === 'TimeoutError'
            ? 'Request timed out'
            : (error && error.message ? error.message : 'Unknown error')
    };
}

function validateOptions(options) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
        throw new Error('Options must be an object');
    }

    const timeout = options.timeout === undefined ? 30000 : Number(options.timeout);
    if (!Number.isInteger(timeout) || timeout < 5000 || timeout > 120000) {
        throw new Error('Timeout must be between 5000 and 120000 milliseconds');
    }

    const limit = options.limit === undefined ? 10 : Number(options.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new Error('Limit must be between 1 and 50');
    }

    const market = String(options.market || options.country || 'ID').toUpperCase();
    if (!/^[A-Z]{2}$/.test(market)) {
        throw new Error('Market must be a two-letter country code');
    }

    return { timeout, limit, market };
}

function readErrorSnippet(rawData) {
    if (rawData === null || rawData === undefined) {
        return '';
    }

    if (typeof rawData === 'object') {
        const baseError = rawData?.error?.message || (typeof rawData?.error === 'string' ? rawData.error : '');
        const desc = typeof rawData?.error_description === 'string' ? rawData.error_description : '';
        const combined = [baseError, desc].filter(Boolean).join(': ');
        if (combined) {
            return combined;
        }
        try {
            return JSON.stringify(rawData).slice(0, 220);
        } catch {
            return '';
        }
    }

    return String(rawData)
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 220);
}

async function httpRequest(url, options = {}) {
    const timeoutMs = options.timeout || 20000;
    const response = await fetch(url, {
        method: options.method || 'GET',
        headers: options.headers || {},
        body: options.body,
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs)
    });

    const text = await response.text();
    let data = text;

    try {
        data = JSON.parse(text);
    } catch {
        data = text;
    }

    return {
        status: response.status,
        ok: response.ok,
        headers: response.headers,
        data
    };
}

async function fetchJson(url, options = {}) {
    const res = await httpRequest(url, {
        ...options,
        headers: {
            Accept: 'application/json',
            'User-Agent': options.userAgent || 'spotifyplay/1.0',
            ...(options.headers || {})
        }
    });

    const data = typeof res.data === 'object' && res.data !== null ? res.data : null;

    if (!res.ok) {
        const detailText = readErrorSnippet(res.data);
        const label = options.label ? `[${options.label}] ` : '';
        const message = detailText
            ? `${label}HTTP ${res.status} - ${detailText}`
            : `${label}Request failed with HTTP ${res.status}`;
        const err = new Error(message);
        err.statusCode = res.status;
        throw err;
    }

    if (!data) {
        const label = options.label ? `[${options.label}] ` : '';
        throw new Error(`${label}Response is not valid JSON`);
    }

    return data;
}

const randomBytes = n => crypto.randomBytes(n);
const encodeBase64 = b => Buffer.from(b).toString('base64');
const decodeBase64 = s => Buffer.from(String(s).trim(), 'base64');
const toHex = b => Buffer.from(b).toString('hex');
const concatBuffers = (...parts) => Buffer.concat(parts.map(x => Buffer.isBuffer(x) ? x : Buffer.from(x)));
const toUint32BE = n => {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n >>> 0);
    return b;
};
const randomPath = () => `/${toHex(randomBytes(6))}/${toHex(randomBytes(8))}/${toHex(randomBytes(6))}`;
const randomHeader = () => `x-${toHex(randomBytes(8))}`;

function spdlInfo(kind, pathStr, rid, ver, exp) {
    const prefix = {
        env: 'spdl-env:1:',
        req: 'spdl-req:1:',
        aad: 'spdl-aad:',
        raqd: 'spdl-req-aad:'
    }[kind];

    if (kind === 'env' || kind === 'req') {
        return concatBuffers(textEncoder.encode(prefix), textEncoder.encode(pathStr), Buffer.from([0]), rid);
    }

    return concatBuffers(
        textEncoder.encode(prefix),
        Buffer.from([ver, 0, 0, 0, 0]),
        toUint32BE(exp),
        textEncoder.encode(pathStr),
        Buffer.from([0]),
        rid
    );
}

function generateSpdlKeyPair() {
    return crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
}

function exportSpdlPub(pub) {
    const jwk = pub.export({ format: 'jwk' });
    return concatBuffers(
        Buffer.from([4]),
        Buffer.from(jwk.x, 'base64url'),
        Buffer.from(jwk.y, 'base64url')
    );
}

function importSpdlPub(raw) {
    if (raw.length !== 65 || raw[0] !== 4) {
        throw new Error('Public key tidak valid');
    }

    return crypto.createPublicKey({
        key: {
            kty: 'EC',
            crv: 'P-256',
            x: raw.subarray(1, 33).toString('base64url'),
            y: raw.subarray(33).toString('base64url')
        },
        format: 'jwk'
    });
}

function computeSpdlShared(priv, peer) {
    return crypto.diffieHellman({ privateKey: priv, publicKey: importSpdlPub(peer) });
}

function deriveSpdlKey(secret, salt, input) {
    return Buffer.from(crypto.hkdfSync('sha256', secret, salt, input, 32));
}

function gcmEncrypt(key, iv, plain, aad) {
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(aad);
    return concatBuffers(cipher.update(plain), cipher.final(), cipher.getAuthTag());
}

function gcmDecrypt(key, iv, cipherText, aad) {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(aad);
    decipher.setAuthTag(cipherText.subarray(-16));
    return concatBuffers(decipher.update(cipherText.subarray(0, -16)), decipher.final());
}

function packEnvelope(e) {
    return concatBuffers(
        Buffer.from([e.v, e.f]),
        toUint32BE(e.exp),
        e.rid,
        e.salt,
        e.pub,
        e.iv,
        toUint32BE(e.ct.length),
        e.ct
    );
}

function unpackEnvelope(buf) {
    if (buf.length < 119) {
        throw new Error('Response terenkripsi terlalu pendek');
    }

    const v = buf[0];
    const f = buf[1];
    const exp = buf.readUInt32BE(2);
    const rid = buf.subarray(6, 22);
    const salt = buf.subarray(22, 38);
    const pub = buf.subarray(38, 103);
    const iv = buf.subarray(103, 115);
    const len = buf.readUInt32BE(115);
    const ct = buf.subarray(119);

    if (ct.length !== len) {
        throw new Error('Panjang ciphertext tidak cocok');
    }

    return { v, f, exp, rid, salt, pub, iv, ct };
}

class SpotubeDL {
    constructor(base = SPOTUBEDL_BASE) {
        this.base = base.replace(/\/$/, '');
        this.serverKey = null;
        this.headers = {
            'User-Agent': SPOTUBEDL_UA,
            Origin: this.base,
            Referer: `${this.base}/`
        };
    }

    async serverPub(timeout = 30000) {
        if (this.serverKey) {
            return this.serverKey;
        }

        const response = await fetch(this.base + randomPath(), {
            method: 'GET',
            headers: {
                ...this.headers,
                Accept: 'text/plain',
                'Cache-Control': 'no-store'
            },
            signal: AbortSignal.timeout(timeout)
        });

        const text = await response.text();
        if (!response.ok) {
            const snippet = readErrorSnippet(text);
            throw new Error(
                snippet
                    ? `[spotubedl-key] HTTP ${response.status} - ${snippet}`
                    : `[spotubedl-key] HTTP ${response.status}`
            );
        }

        const key = decodeBase64(text);
        if (key.length !== 65 || key[0] !== 4) {
            throw new Error('Public key server tidak valid');
        }

        this.serverKey = key;
        return key;
    }

    async securePost(apiPath, body = null, timeout = 30000) {
        const postPath = randomPath();
        const postUrl = this.base + postPath;
        const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
        const payload = JSON.stringify({ path: normalizedPath, method: 'POST', body });
        const serverPub = await this.serverPub(timeout);
        const { privateKey, publicKey } = generateSpdlKeyPair();
        const clientPub = exportSpdlPub(publicKey);
        const secret = computeSpdlShared(privateKey, serverPub);
        const rid = randomBytes(16);
        const salt = randomBytes(16);
        const iv = randomBytes(12);
        const exp = Math.floor(Date.now() / 1000) + 60;
        const key = deriveSpdlKey(secret, salt, spdlInfo('req', postPath, rid));
        const aad = spdlInfo('raqd', postPath, rid, 1, exp);
        const ct = gcmEncrypt(key, iv, Buffer.from(payload, 'utf8'), aad);
        const envelope = packEnvelope({ v: 1, f: 2, exp, rid, salt, pub: clientPub, iv, ct });

        const response = await fetch(postUrl, {
            method: 'POST',
            headers: {
                ...this.headers,
                [randomHeader()]: encodeBase64(clientPub),
                'Content-Type': 'application/octet-stream',
                Accept: 'application/octet-stream, application/json'
            },
            body: envelope,
            signal: AbortSignal.timeout(timeout)
        });

        const rawBuf = Buffer.from(await response.arrayBuffer());
        if (!response.ok) {
            this.serverKey = null;
            const snippet = readErrorSnippet(rawBuf.toString('utf8'));
            throw new Error(
                snippet
                    ? `[spotubedl] HTTP ${response.status} - ${snippet}`
                    : `[spotubedl] HTTP ${response.status}`
            );
        }

        let env;
        try {
            env = unpackEnvelope(rawBuf);
        } catch (err) {
            this.serverKey = null;
            const snippet = readErrorSnippet(rawBuf.toString('utf8'));
            throw new Error(snippet ? `${err.message} (${snippet})` : err.message);
        }

        if (env.v !== 1) {
            this.serverKey = null;
            throw new Error('Versi envelope tidak didukung');
        }

        let plain;
        try {
            const key2 = deriveSpdlKey(
                computeSpdlShared(privateKey, env.pub),
                env.salt,
                spdlInfo('env', postPath, env.rid)
            );
            plain = gcmDecrypt(key2, env.iv, env.ct, spdlInfo('aad', postPath, env.rid, env.v, env.exp));
        } catch (err) {
            this.serverKey = null;
            throw err;
        }

        return { ok: true, data: JSON.parse(plain.toString('utf8')) };
    }

    search(query, timeout = 30000) {
        return this.securePost('/api/info/search', { query }, timeout);
    }
}

const spotubeClient = new SpotubeDL();

function extractEntityId(raw, expectedType) {
    if (!raw || typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    const typePattern = expectedType || 'track|album|artist|playlist';

    const uriMatch = trimmed.match(new RegExp(`^spotify:(?:${typePattern}):([A-Za-z0-9]+)$`, 'i'));
    if (uriMatch && uriMatch[1]) return uriMatch[1];

    const urlMatch = trimmed.match(new RegExp(`open\\.spotify\\.com\\/(?:intl-[a-z0-9-]+\\/)?(?:${typePattern})\\/([A-Za-z0-9]+)`, 'i'));
    if (urlMatch && urlMatch[1]) return urlMatch[1];

    if (/^[A-Za-z0-9]{22}$/.test(trimmed)) return trimmed;

    return '';
}

function normalizeImages(item) {
    const rawList = Array.isArray(item.images)
        ? item.images
        : (Array.isArray(item.album?.images) ? item.album.images : []);

    const urls = rawList
        .map(img => (typeof img === 'string' ? img.trim() : (img && typeof img.url === 'string' ? img.url.trim() : '')))
        .filter(Boolean);

    const directCandidates = [
        item.cover,
        item.coverUrl,
        item.thumbnail,
        item.image,
        item.artwork
    ].filter(u => typeof u === 'string' && u.trim()).map(u => u.trim());

    const merged = [...new Set([...urls, ...directCandidates])];
    return {
        cover: merged[0] || null,
        images: merged
    };
}

function normalizeArtists(item) {
    if (Array.isArray(item.artists)) {
        return item.artists
            .map(artist => {
                if (typeof artist === 'string') {
                    const name = artist.trim();
                    return name ? { id: null, name, url: null } : null;
                }
                if (artist && typeof artist === 'object') {
                    const id = artist.id || extractEntityId(artist.external_urls?.spotify || artist.url || artist.uri || '', 'artist') || null;
                    const name = typeof artist.name === 'string' ? artist.name.trim() : (typeof artist.title === 'string' ? artist.title.trim() : null);
                    const url = artist.external_urls?.spotify || (typeof artist.url === 'string' ? artist.url : null) || (id && /^[A-Za-z0-9]{22}$/.test(String(id)) ? `https://open.spotify.com/artist/${id}` : null);
                    return (name || id) ? { id, name, url } : null;
                }
                return null;
            })
            .filter(Boolean);
    }

    const artistText = typeof item.artists === 'string'
        ? item.artists
        : (typeof item.artist === 'string' ? item.artist : '');

    if (artistText.trim()) {
        return artistText
            .split(/\s*,\s*/)
            .map(name => name.trim())
            .filter(Boolean)
            .map(name => ({ id: null, name, url: null }));
    }

    if (item.artist && typeof item.artist === 'object') {
        const id = item.artist.id || extractEntityId(item.artist.external_urls?.spotify || item.artist.url || '', 'artist') || null;
        const name = item.artist.name || item.artist.title || null;
        const url = item.artist.external_urls?.spotify || item.artist.url || (id && /^[A-Za-z0-9]{22}$/.test(String(id)) ? `https://open.spotify.com/artist/${id}` : null);
        return (name || id) ? [{ id, name, url }] : [];
    }

    return [];
}

function normalizeAlbum(item) {
    const releaseFallback = parseReleaseDate(item.release_date || item.releaseDate);

    if (item.album && typeof item.album === 'object') {
        const id = item.album.id || extractEntityId(item.album.external_urls?.spotify || item.album.url || item.album.uri || '', 'album') || null;
        const name = item.album.name || item.album.title || null;
        if (!name && !id) return null;
        return {
            id,
            name,
            releaseDate: parseReleaseDate(item.album.release_date || item.album.releaseDate) || releaseFallback,
            totalTracks: item.album.total_tracks ?? item.album.totalTracks ?? null,
            url: item.album.external_urls?.spotify || item.album.url || (id && /^[A-Za-z0-9]{22}$/.test(String(id)) ? `https://open.spotify.com/album/${id}` : null)
        };
    }

    const albumName = typeof item.album === 'string'
        ? item.album.trim()
        : (typeof item.albumName === 'string' ? item.albumName.trim() : '');

    if (!albumName) return null;

    return {
        id: null,
        name: albumName,
        releaseDate: releaseFallback,
        totalTracks: null,
        url: null
    };
}

function parseDurationMs(item) {
    if (typeof item.duration_ms === 'number' && Number.isFinite(item.duration_ms)) {
        return Math.round(item.duration_ms);
    }
    if (typeof item.durationMs === 'number' && Number.isFinite(item.durationMs)) {
        return Math.round(item.durationMs);
    }
    if (typeof item.duration_sec === 'number' && Number.isFinite(item.duration_sec)) {
        return Math.round(item.duration_sec * 1000);
    }
    if (typeof item.durationSeconds === 'number' && Number.isFinite(item.durationSeconds)) {
        return Math.round(item.durationSeconds * 1000);
    }
    if (typeof item.duration === 'number' && Number.isFinite(item.duration)) {
        return item.duration >= 10000 ? Math.round(item.duration) : Math.round(item.duration * 1000);
    }
    if (typeof item.duration === 'string' && item.duration.trim()) {
        const sec = parseDurationToSeconds(item.duration);
        return sec !== null ? sec * 1000 : null;
    }
    return null;
}

function mapEmbedTrackItem(item, index) {
    if (!item || typeof item !== 'object') {
        return null;
    }

    const rawUri = typeof item.uri === 'string' ? item.uri : '';
    const trackId = item.id
        || extractEntityId(rawUri || item.external_urls?.spotify || item.url || '', 'track')
        || null;
    const isSpotifyIdFormat = Boolean(trackId && /^[A-Za-z0-9]{22}$/.test(String(trackId)));
    let artists = normalizeArtists(item);

    if (!artists.length && typeof item.subtitle === 'string' && item.subtitle.trim()) {
        artists = item.subtitle
            .replace(/\u00a0/g, ' ')
            .split(',')
            .map(name => name.trim())
            .filter(Boolean)
            .map(name => ({ id: null, name, url: null }));
    }

    const durationMs = parseDurationMs(item);
    return {
        index: index + 1,
        id: trackId,
        name: item.title || item.name || null,
        artists,
        durationMs,
        duration: durationMs !== null ? formatClock(durationMs / 1000) : null,
        explicit: item.explicit ?? item.isExplicit ?? null,
        previewUrl: item.preview_url || item.previewUrl || item.audioPreview?.url || null,
        url: item.external_urls?.spotify || (isSpotifyIdFormat ? `https://open.spotify.com/track/${trackId}` : null),
        uri: rawUri || (isSpotifyIdFormat ? `spotify:track:${trackId}` : null)
    };
}

function extractEmbedTracks(entity, type) {
    if (type === 'track' || !entity || typeof entity !== 'object') {
        return [];
    }

    const rawList = Array.isArray(entity.trackList)
        ? entity.trackList
        : (Array.isArray(entity.tracks?.items)
            ? entity.tracks.items.map(entry => (entry && entry.track ? entry.track : entry))
            : []);

    return rawList
        .map((item, idx) => mapEmbedTrackItem(item, idx))
        .filter(Boolean);
}

function mapSpotubeItem(item, type) {
    if (!item || typeof item !== 'object') {
        return null;
    }

    const { cover, images } = normalizeImages(item);
    const rawUrl = item.external_urls?.spotify
        || item.spotifyUrl
        || (typeof item.url === 'string' ? item.url : null)
        || null;
    const id = item.id
        || item.spotifyId
        || extractEntityId(rawUrl || item.uri || '', type)
        || null;
    const isSpotifyIdFormat = Boolean(id && /^[A-Za-z0-9]{22}$/.test(String(id)));
    const url = (rawUrl && rawUrl.includes('open.spotify.com'))
        ? rawUrl
        : (isSpotifyIdFormat ? `https://open.spotify.com/${type}/${id}` : rawUrl);
    const uri = item.uri || (isSpotifyIdFormat ? `spotify:${type}:${id}` : null);
    const owner = item.owner && typeof item.owner === 'object'
        ? {
            id: item.owner.id || null,
            name: item.owner.display_name || item.owner.name || null,
            url: item.owner.external_urls?.spotify || item.owner.url || null
        }
        : (typeof item.owner === 'string' && item.owner.trim()
            ? { id: null, name: item.owner.trim(), url: null }
            : null);

    const albumObj = normalizeAlbum(item);
    const rawTracks = type !== 'track'
        ? (Array.isArray(item.tracks)
            ? item.tracks
            : (Array.isArray(item.tracks?.items)
                ? item.tracks.items.map(entry => (entry && entry.track ? entry.track : entry))
                : (Array.isArray(item.trackList) ? item.trackList : [])))
        : [];
    const mappedTracks = rawTracks
        .map((trackItem, idx) => mapEmbedTrackItem(trackItem, idx))
        .filter(Boolean);

    const result = {
        type,
        id,
        name: item.name || item.title || null,
        artists: normalizeArtists(item),
        album: albumObj,
        releaseDate: parseReleaseDate(item.release_date || item.releaseDate) || albumObj?.releaseDate || null,
        cover,
        images,
        durationMs: parseDurationMs(item),
        explicit: item.explicit ?? null,
        popularity: item.popularity ?? null,
        genres: Array.isArray(item.genres) ? item.genres : [],
        followers: item.followers?.total ?? (typeof item.followers === 'number' ? item.followers : null),
        totalTracks: item.total_tracks ?? item.totalTracks ?? item.tracks?.total ?? item.trackCount ?? (mappedTracks.length || null),
        owner,
        description: item.description || null,
        previewUrl: item.preview_url || item.previewUrl || null,
        url,
        uri,
        source: 'spotubedl'
    };

    if (type !== 'track') {
        result.tracks = mappedTracks;
    }

    return result;
}

function extractSpotubeBucket(data, keys) {
    if (!data || typeof data !== 'object') {
        return [];
    }

    for (const key of keys) {
        if (Array.isArray(data[key])) {
            return data[key];
        }
    }

    if (data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
        for (const key of keys) {
            if (Array.isArray(data.data[key])) {
                return data.data[key];
            }
        }
    }

    return [];
}

function buildSearchQueryCandidates(rawQuery) {
    const cleaned = String(rawQuery || '').trim();
    const split = splitQueryTitleArtist(cleaned);
    const list = [cleaned];

    if (split.artist) {
        list.push(`${split.title} ${split.artist}`);
        list.push(split.title);
    }

    return [...new Set(list.filter(Boolean))];
}

function countSearchItems(result) {
    return (
        result.tracks.length +
        result.albums.length +
        result.artists.length +
        result.playlists.length
    );
}

async function searchSpotube(query, types, config) {
    const bucketKeys = {
        track: ['tracks', 'results'],
        album: ['albums'],
        artist: ['artists'],
        playlist: ['playlists']
    };

    const candidates = buildSearchQueryCandidates(query);
    let lastResult = {
        query,
        source: 'spotubedl',
        tracks: [],
        albums: [],
        artists: [],
        playlists: []
    };

    for (const q of candidates) {
        const response = await spotubeClient.search(q, config.timeout);
        if (!response.ok) {
            throw new Error('Gagal melakukan pencarian Spotify via SpotubeDL');
        }

        const data = response.data || {};
        const result = {
            query,
            source: 'spotubedl',
            tracks: [],
            albums: [],
            artists: [],
            playlists: []
        };

        for (const type of VALID_TYPES) {
            if (types.includes(type)) {
                const rawItems = extractSpotubeBucket(data, bucketKeys[type]);
                result[`${type}s`] = rawItems
                    .slice(0, config.limit)
                    .map(item => mapSpotubeItem(item, type))
                    .filter(Boolean);
            }
        }

        lastResult = result;
        if (countSearchItems(result) > 0) {
            return result;
        }
    }

    return lastResult;
}

async function search(query, options = {}) {
    try {
        if (typeof query !== 'string' || !query.trim()) {
            throw new Error('Search query is required');
        }

        const config = validateOptions(options);
        const requestedType = String(options.type || 'all').toLowerCase();
        const types = requestedType === 'all' ? VALID_TYPES : [requestedType];

        if (types.some(type => !VALID_TYPES.includes(type))) {
            throw new Error('Type must be all, track, album, artist, or playlist');
        }

        return success(await searchSpotube(query.trim(), types, config));
    } catch (error) {
        return failure(error);
    }
}

function isSpotifyInput(input) {
    const value = String(input || '').trim();
    if (!value) return false;
    if (/^spotify:(track|album|artist|playlist):[A-Za-z0-9]+$/i.test(value)) return true;
    if (/^[A-Za-z0-9]{22}$/.test(value)) return true;
    return /^https?:\/\/open\.spotify\.com\//i.test(value);
}

function parseSpotifyInput(input, expectedType) {
    if (typeof input !== 'string' || !input.trim()) {
        throw new Error('Spotify URL or ID is required');
    }

    const value = input.trim();
    const uriMatch = value.match(/^spotify:(track|album|artist|playlist):([A-Za-z0-9]+)$/i);

    if (uriMatch) {
        const type = uriMatch[1].toLowerCase();
        if (expectedType && type !== expectedType) {
            throw new Error(`Expected a Spotify ${expectedType} URL or ID`);
        }
        return { type, id: uriMatch[2] };
    }

    if (/^[A-Za-z0-9]{22}$/.test(value)) {
        if (!expectedType) {
            throw new Error('Type is required when using a Spotify ID');
        }
        return { type: expectedType, id: value };
    }

    if (!/^https?:\/\//i.test(value)) {
        throw new Error('URL must use the open.spotify.com domain');
    }

    const url = new URL(value);
    if (url.hostname.toLowerCase() !== 'open.spotify.com') {
        throw new Error('URL must use the open.spotify.com domain');
    }

    const parts = url.pathname.split('/').filter(Boolean);
    const typeIndex = parts.findIndex(part => VALID_TYPES.includes(part));

    if (typeIndex < 0 || !parts[typeIndex + 1]) {
        throw new Error('Spotify URL does not contain a track, album, artist, or playlist ID');
    }

    const type = parts[typeIndex];
    if (expectedType && type !== expectedType) {
        throw new Error(`Expected a Spotify ${expectedType} URL or ID`);
    }

    return { type, id: parts[typeIndex + 1] };
}

function findEntity(value, type, id, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 12) {
        return null;
    }

    if ((value.id === id || value.uri === `spotify:${type}:${id}`) && (value.name || value.title)) {
        return value;
    }

    for (const child of Object.values(value)) {
        const found = findEntity(child, type, id, depth + 1);
        if (found) {
            return found;
        }
    }

    return null;
}

function mergeEntityData(primary, secondary) {
    if (!primary) return secondary || null;
    if (!secondary) return primary;

    const mergedImages = [
        ...(Array.isArray(primary.images) ? primary.images : []),
        ...(Array.isArray(secondary.images) ? secondary.images : []),
        primary.cover,
        secondary.cover
    ].filter(u => typeof u === 'string' && u.trim()).map(u => u.trim());
    const uniqueImages = [...new Set(mergedImages)];

    const primaryTracks = Array.isArray(primary.tracks) ? primary.tracks : [];
    const secondaryTracks = Array.isArray(secondary.tracks) ? secondary.tracks : [];
    const mergedTracks = primaryTracks.length ? primaryTracks : secondaryTracks;

    const sources = [primary.source, secondary.source].filter(Boolean);
    const uniqueSources = [...new Set(sources.flatMap(s => String(s).split(' + ')))];

    const resolvedType = primary.type || secondary.type;
    const merged = {
        ...secondary,
        ...primary,
        name: primary.name || secondary.name || null,
        artists: (Array.isArray(primary.artists) && primary.artists.length) ? primary.artists : (secondary.artists || []),
        album: primary.album || secondary.album || null,
        releaseDate: primary.releaseDate || secondary.releaseDate || null,
        cover: uniqueImages[0] || null,
        images: uniqueImages,
        durationMs: primary.durationMs ?? secondary.durationMs ?? null,
        explicit: primary.explicit ?? secondary.explicit ?? null,
        popularity: primary.popularity ?? secondary.popularity ?? null,
        genres: (Array.isArray(primary.genres) && primary.genres.length) ? primary.genres : (secondary.genres || []),
        followers: primary.followers ?? secondary.followers ?? null,
        totalTracks: primary.totalTracks ?? secondary.totalTracks ?? (mergedTracks.length || null),
        owner: primary.owner || secondary.owner || null,
        description: primary.description || secondary.description || null,
        previewUrl: primary.previewUrl || secondary.previewUrl || null,
        source: uniqueSources.join(' + ')
    };

    if (resolvedType !== 'track') {
        merged.tracks = mergedTracks;
    }

    return merged;
}

function formatEntitySummary(item, type) {
    const title = UI.white(item.name || '-');
    const artistStr = Array.isArray(item.artists)
        ? item.artists.map(a => a.name).filter(Boolean).join(', ')
        : '';

    if (type === 'artist') {
        const meta = [];
        if (typeof item.followers === 'number') {
            meta.push(`${item.followers.toLocaleString('id-ID')} followers`);
        }
        if (Array.isArray(item.genres) && item.genres.length) {
            meta.push(item.genres.slice(0, 2).join(', '));
        }
        return meta.length ? `${title} ${UI.dim(`(${meta.join(' | ')})`)}` : title;
    }

    if (type === 'album') {
        const meta = [];
        if (item.releaseDate) meta.push(String(item.releaseDate).slice(0, 4));
        if (typeof item.totalTracks === 'number') meta.push(`${item.totalTracks} tracks`);
        const base = artistStr ? `${title} ${UI.dim('-')} ${UI.gray(artistStr)}` : title;
        return meta.length ? `${base} ${UI.dim(`(${meta.join(' | ')})`)}` : base;
    }

    if (type === 'playlist') {
        const ownerName = item.owner?.name || '';
        const meta = [];
        if (typeof item.totalTracks === 'number') meta.push(`${item.totalTracks} tracks`);
        if (typeof item.followers === 'number') meta.push(`${item.followers.toLocaleString('id-ID')} followers`);
        const base = ownerName ? `${title} ${UI.dim('-')} ${UI.gray(ownerName)}` : title;
        return meta.length ? `${base} ${UI.dim(`(${meta.join(' | ')})`)}` : base;
    }

    return title;
}

async function detailFromEmbed(type, id, config) {
    const spotifyUrl = `https://open.spotify.com/${type}/${id}`;
    const oembed = await fetchJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`, {
        timeout: config.timeout,
        label: 'spotify-oembed',
        userAgent: 'Mozilla/5.0'
    }).catch(() => null);

    const response = await fetch(`https://open.spotify.com/embed/${type}/${id}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(config.timeout)
    });
    const html = await response.text();
    const nextData = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    let entity = null;

    if (nextData) {
        try {
            const parsed = JSON.parse(nextData[1]);
            entity = parsed?.props?.pageProps?.state?.data?.entity || findEntity(parsed, type, id);
        } catch {
            entity = null;
        }
    }

    let artists = Array.isArray(entity?.artists)
        ? entity.artists.map(artist => {
            const artistId = artist.id || (typeof artist.uri === 'string' ? artist.uri.split(':').pop() : null);
            return {
                id: artistId || null,
                name: artist.name || null,
                url: artistId ? `https://open.spotify.com/artist/${artistId}` : null
            };
        })
        : [];

    if (!artists.length && (type === 'track' || type === 'album') && typeof entity?.subtitle === 'string' && entity.subtitle.trim()) {
        artists = entity.subtitle
            .replace(/\u00a0/g, ' ')
            .split(',')
            .map(name => name.trim())
            .filter(Boolean)
            .map(name => ({ id: null, name, url: null }));
    }

    let owner = null;
    if (entity?.owner && typeof entity.owner === 'object') {
        const ownerId = entity.owner.id || null;
        const ownerName = entity.owner.display_name || entity.owner.name || null;
        owner = {
            id: ownerId,
            name: ownerName,
            url: entity.owner.external_urls?.spotify || (ownerId ? `https://open.spotify.com/user/${ownerId}` : null)
        };
    } else if (entity?.ownerV2?.data?.name) {
        owner = {
            id: null,
            name: entity.ownerV2.data.name,
            url: null
        };
    } else if (type === 'playlist' && typeof entity?.subtitle === 'string' && entity.subtitle.trim()) {
        owner = {
            id: null,
            name: entity.subtitle.trim(),
            url: null
        };
    }

    const coverSources = Array.isArray(entity?.visualIdentity?.image)
        ? entity.visualIdentity.image
        : (Array.isArray(entity?.coverArt?.sources) ? entity.coverArt.sources : []);
    const imageUrls = [
        ...(Array.isArray(entity?.images) ? entity.images.map(img => (typeof img === 'string' ? img : img?.url)) : []),
        ...coverSources.map(img => (typeof img === 'string' ? img : img?.url)),
        oembed?.thumbnail_url
    ].filter(u => typeof u === 'string' && u.trim()).map(u => u.trim());
    const uniqueImages = [...new Set(imageUrls)];

    const tracks = extractEmbedTracks(entity, type);
    const releaseDate = parseReleaseDate(
        entity?.releaseDate || entity?.release_date || entity?.album?.release_date || entity?.album?.releaseDate
    );
    const totalTracks = entity?.total_tracks
        ?? entity?.totalTracks
        ?? entity?.tracks?.total
        ?? (tracks.length || null);

    const result = {
        type,
        id,
        name: entity?.name || entity?.title || oembed?.title || null,
        artists,
        album: entity?.album
            ? {
                id: entity.album.id || null,
                name: entity.album.name || null,
                releaseDate: parseReleaseDate(entity.album.release_date || entity.album.releaseDate),
                totalTracks: entity.album.total_tracks ?? null,
                url: entity.album.id ? `https://open.spotify.com/album/${entity.album.id}` : null
            }
            : null,
        releaseDate,
        cover: uniqueImages[0] || null,
        images: uniqueImages,
        durationMs: parseDurationMs(entity || {}),
        explicit: entity?.explicit ?? entity?.isExplicit ?? null,
        popularity: null,
        genres: Array.isArray(entity?.genres) ? entity.genres : [],
        followers: entity?.followers?.total ?? (typeof entity?.followers === 'number' ? entity.followers : null),
        totalTracks,
        owner,
        description: typeof entity?.description === 'string' && entity.description.trim() ? entity.description.trim() : null,
        previewUrl: entity?.preview_url || entity?.audioPreview?.url || null,
        url: spotifyUrl,
        uri: `spotify:${type}:${id}`,
        embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
        source: 'spotify-oembed-embed'
    };

    if (type !== 'track') {
        result.tracks = tracks;
    }

    return result;
}

async function enrichDetailWithSpotubedl(embedResult, config) {
    if (!embedResult || !embedResult.name) {
        return embedResult;
    }

    const type = embedResult.type;
    const needsEnrichment = type === 'track'
        ? (!embedResult.album || !embedResult.cover || embedResult.durationMs === null || !embedResult.artists.length || embedResult.explicit === null)
        : type === 'album'
            ? (!embedResult.cover || !embedResult.artists.length || !embedResult.releaseDate || embedResult.totalTracks === null)
            : type === 'artist'
                ? (!embedResult.cover || !embedResult.genres.length || embedResult.followers === null || embedResult.popularity === null)
                : (!embedResult.cover || !embedResult.owner || !embedResult.description || embedResult.totalTracks === null);

    if (!needsEnrichment) {
        return embedResult;
    }

    try {
        const artistText = (type === 'track' || type === 'album')
            ? embedResult.artists.map(a => a.name).filter(Boolean).join(' ')
            : '';
        const lookupQuery = [embedResult.name, artistText].filter(Boolean).join(' ').trim();
        const searchRes = await search(lookupQuery, {
            type,
            limit: 10,
            timeout: config.timeout
        });

        if (!searchRes.status) {
            return embedResult;
        }

        const candidates = Array.isArray(searchRes.result[`${type}s`])
            ? searchRes.result[`${type}s`]
            : [];
        const matched = candidates.find(item => item && item.id === embedResult.id);

        if (!matched) {
            return embedResult;
        }

        return mergeEntityData(embedResult, matched);
    } catch {
        return embedResult;
    }
}

async function detail(input, options = {}) {
    try {
        const config = validateOptions(options);
        const expectedType = options.type ? String(options.type).toLowerCase() : null;

        if (expectedType && !VALID_TYPES.includes(expectedType)) {
            throw new Error('Type must be track, album, artist, or playlist');
        }

        const { type, id } = parseSpotifyInput(input, expectedType);
        const embedResult = await detailFromEmbed(type, id, config);
        if (options.skipEnrich) {
            return success(embedResult);
        }
        return success(await enrichDetailWithSpotubedl(embedResult, config));
    } catch (error) {
        return failure(error);
    }
}

async function track(input, options = {}) {
    return detail(input, { ...options, type: 'track' });
}

async function artist(input, options = {}) {
    return detail(input, { ...options, type: 'artist' });
}

async function album(input, options = {}) {
    return detail(input, { ...options, type: 'album' });
}

async function playlist(input, options = {}) {
    return detail(input, { ...options, type: 'playlist' });
}

function mapLyrics(item) {
    return {
        id: item.id || null,
        name: item.name || item.trackName || null,
        trackName: item.trackName || null,
        artistName: item.artistName || null,
        albumName: item.albumName || null,
        duration: item.duration ?? null,
        instrumental: Boolean(item.instrumental),
        hasWordSync: Boolean(item.hasWordSync),
        plainLyrics: item.plainLyrics || null,
        syncedLyrics: item.syncedLyrics || null,
        source: 'lrclib'
    };
}

function pickBestLyricsItem(items, durationSec = null) {
    if (!Array.isArray(items) || !items.length) return null;

    const scored = items.map(item => {
        let score = 0;
        if (!item.instrumental) score += 100;
        if (item.syncedLyrics) score += 50;
        if (item.plainLyrics) score += 20;
        if (durationSec && typeof item.duration === 'number') {
            const diff = Math.abs(item.duration - durationSec);
            if (diff <= 3) score += 40;
            else if (diff <= 8) score += 20;
            else score -= Math.min(30, diff);
        }
        return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0].item;
}

async function searchLyrics(query, options = {}) {
    try {
        const config = validateOptions(options);
        let trackName = String(options.trackName || options.track || '').trim();
        let artistName = String(options.artistName || options.artist || '').trim();
        const albumName = String(options.albumName || options.album || '').trim();
        const rawQuery = typeof query === 'string' ? query.trim() : '';

        if (rawQuery) {
            const split = splitQueryTitleArtist(rawQuery);
            if (!trackName) trackName = split.title;
            if (!artistName && split.artist) artistName = split.artist;
        }

        if (!trackName && !artistName && !rawQuery) {
            throw new Error('Track name or artist name is required');
        }

        const headers = { 'User-Agent': 'xvnsync-scraper (https://github.com/xvnsync/scraper)' };
        let data = [];

        if (trackName || artistName) {
            const params = new URLSearchParams();
            if (trackName) params.set('track_name', trackName);
            if (artistName) params.set('artist_name', artistName);
            if (albumName) params.set('album_name', albumName);

            const res = await fetchJson(`https://lrclib.net/api/search?${params}`, {
                timeout: config.timeout,
                label: 'lrclib',
                headers
            });
            if (Array.isArray(res)) data = res;
        }

        if (!data.length && rawQuery) {
            const fallbackParams = new URLSearchParams({ q: rawQuery });
            const res = await fetchJson(`https://lrclib.net/api/search?${fallbackParams}`, {
                timeout: config.timeout,
                label: 'lrclib',
                headers
            });
            if (Array.isArray(res)) data = res;
        }

        const items = data.slice(0, config.limit).map(mapLyrics);

        return success({
            query: rawQuery || [trackName, artistName].filter(Boolean).join(' - '),
            source: 'lrclib',
            total: data.length,
            items
        });
    } catch (error) {
        return failure(error);
    }
}

async function lyrics(query, options = {}) {
    try {
        const config = validateOptions(options);

        if (options.id) {
            const data = await fetchJson(`https://lrclib.net/api/get/${encodeURIComponent(options.id)}`, {
                timeout: config.timeout,
                label: 'lrclib',
                headers: { 'User-Agent': 'xvnsync-scraper (https://github.com/xvnsync/scraper)' }
            });

            return success(mapLyrics(data));
        }

        const searched = await searchLyrics(query, { ...options, limit: Math.max(config.limit, 10) });

        if (!searched.status) {
            return searched;
        }

        if (!searched.result.items.length) {
            throw new Error('Lyrics were not found on LRCLIB');
        }

        const best = pickBestLyricsItem(searched.result.items, parseDurationToSeconds(options.duration));
        return success(best || searched.result.items[0]);
    } catch (error) {
        return failure(error);
    }
}

function isChallengePage(data, status) {
    if (status === 403 || status === 503) return true;
    if (typeof data !== 'string') return false;

    return (
        data.includes('Just a moment...') ||
        data.includes('cf-browser-verification') ||
        data.includes('challenge-platform')
    );
}

function extractSpotifyId(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const trimmed = raw.trim();

    const uriMatch = trimmed.match(/^spotify:track:([A-Za-z0-9]+)$/i);
    if (uriMatch && uriMatch[1]) return uriMatch[1];

    const trackMatch = trimmed.match(/open\.spotify\.com\/(?:intl-[a-z0-9-]+\/)?track\/([a-zA-Z0-9]+)/i);
    if (trackMatch && trackMatch[1]) return trackMatch[1];

    const idMatch = trimmed.match(/^([a-zA-Z0-9]{15,30})$/);
    if (idMatch && idMatch[1]) return idMatch[1];

    return '';
}

function normalizeInput(input) {
    if (typeof input === 'string') {
        const trimmed = input.trim();
        const spotifyId = extractSpotifyId(trimmed);
        const spotifyUrl = spotifyId
            ? `https://open.spotify.com/track/${spotifyId}`
            : /^https?:\/\//i.test(trimmed)
                ? trimmed
                : '';
        const parsedQuery = !spotifyId && !spotifyUrl ? splitQueryTitleArtist(trimmed) : { title: '', artist: '' };

        return {
            raw: trimmed,
            spotifyId,
            spotifyUrl,
            title: parsedQuery.title,
            artist: parsedQuery.artist,
            duration: ''
        };
    }

    if (input && typeof input === 'object') {
        const candidateUrl = typeof input.url === 'string' ? input.url.trim() : '';
        const candidateId = input.id !== undefined && input.id !== null ? String(input.id).trim() : '';
        const spotifyId = extractSpotifyId(candidateUrl) || extractSpotifyId(candidateId);
        const spotifyUrl = spotifyId
            ? `https://open.spotify.com/track/${spotifyId}`
            : /^https?:\/\//i.test(candidateUrl)
                ? candidateUrl
                : '';

        return {
            raw: candidateUrl || candidateId || String(input.title || '').trim(),
            spotifyId,
            spotifyUrl,
            title: typeof input.title === 'string' ? input.title.trim() : '',
            artist: typeof input.artist === 'string' ? input.artist.trim() : '',
            duration: input.duration !== undefined && input.duration !== null ? String(input.duration).trim() : ''
        };
    }

    return {
        raw: '',
        spotifyId: '',
        spotifyUrl: '',
        title: '',
        artist: '',
        duration: ''
    };
}

function pickPrimarySpotifyItem(spotifyPayload) {
    if (!spotifyPayload || typeof spotifyPayload !== 'object') return {};

    if (Array.isArray(spotifyPayload.items) && spotifyPayload.items.length > 0 && typeof spotifyPayload.items[0] === 'object') {
        return spotifyPayload.items[0];
    }

    if (spotifyPayload.data && typeof spotifyPayload.data === 'object') {
        if (Array.isArray(spotifyPayload.data.items) && spotifyPayload.data.items.length > 0) {
            return spotifyPayload.data.items[0];
        }
        return spotifyPayload.data;
    }

    if (spotifyPayload.track && typeof spotifyPayload.track === 'object') {
        return spotifyPayload.track;
    }

    return spotifyPayload;
}

async function createSession(forceFresh = false) {
    const cf = loadCloudflareHelper();
    let cfSession = null;

    if (cf) {
        cfSession = await cf.bypassCloudflare(SPOTSAVER_BASE, { forceFresh });
    }

    const headers = {
        'User-Agent': cfSession && cfSession.userAgent
            ? cfSession.userAgent
            : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Referer: `${SPOTSAVER_BASE}/en/spotify-track-downloader/`,
        Origin: SPOTSAVER_BASE,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9,id;q=0.8'
    };

    if (cfSession && cfSession.cookieString) {
        headers.Cookie = cfSession.cookieString;
    }

    return { headers, cfSession, hasHelper: Boolean(cf) };
}

async function requestWithCf(requestFn) {
    let session = await createSession(false);
    let res = await requestFn(session.headers);

    if (isChallengePage(res.data, res.status) && session.hasHelper) {
        session = await createSession(true);
        res = await requestFn(session.headers);
    }

    return res;
}

function extractVideoId(payload) {
    if (!payload || typeof payload !== 'object') return '';

    const candidates = [
        payload.videoId,
        payload.video_id,
        payload.youtubeId,
        payload.youtube_id,
        payload.id,
        payload.data && payload.data.videoId,
        payload.data && payload.data.video_id,
        payload.data && payload.data.id,
        Array.isArray(payload.items) && payload.items[0] && (payload.items[0].videoId || payload.items[0].id),
        Array.isArray(payload.candidates) && payload.candidates[0] && (payload.candidates[0].videoId || payload.candidates[0].id),
        payload.track && payload.track.videoId
    ];

    for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate.trim() && !candidate.includes('http') && !candidate.includes('/')) {
            return candidate.trim();
        }
    }

    return '';
}

function extractCandidateIds(payload) {
    if (!payload || typeof payload !== 'object') return [];

    const rawList =
        (Array.isArray(payload.candidateIds) && payload.candidateIds) ||
        (Array.isArray(payload.candidate_ids) && payload.candidate_ids) ||
        (Array.isArray(payload.candidates) && payload.candidates) ||
        (payload.data && Array.isArray(payload.data.candidateIds) && payload.data.candidateIds) ||
        [];

    return rawList
        .map(item => {
            if (typeof item === 'string') return item.trim();
            if (item && typeof item === 'object') return String(item.videoId || item.id || '').trim();
            return '';
        })
        .filter(Boolean);
}

function pickBestDownloadUrl(payload) {
    if (!payload || typeof payload !== 'object') return '';

    const candidates = [
        payload.downloadUrl,
        payload.download_url,
        payload.url,
        payload.streamUrl,
        payload.stream_url,
        payload.mp3Url,
        payload.mp3_url,
        payload.link,
        payload.file
    ];

    for (const candidate of candidates) {
        if (typeof candidate === 'string' && /^https?:\/\//i.test(candidate.trim())) {
            return candidate.trim();
        }
    }

    if (payload.data && typeof payload.data === 'object') {
        return pickBestDownloadUrl(payload.data);
    }

    return '';
}

function extractMetadata(spotifyPayload, idPayload, downloadPayload, parsedInput, videoId) {
    const src = pickPrimarySpotifyItem(spotifyPayload);

    const title =
        (typeof src.title === 'string' && src.title.trim()) ||
        (typeof src.name === 'string' && src.name.trim()) ||
        (idPayload && typeof idPayload.title === 'string' && idPayload.title.trim()) ||
        (downloadPayload && typeof downloadPayload.title === 'string' && downloadPayload.title.trim()) ||
        parsedInput.title ||
        '';

    const artist =
        (typeof src.artist === 'string' && src.artist.trim()) ||
        (typeof src.artists === 'string' && src.artists.trim()) ||
        (Array.isArray(src.artists) &&
            src.artists
                .map(a => (typeof a === 'string' ? a : (a && typeof a.name === 'string' ? a.name : '')))
                .filter(Boolean)
                .join(', ')) ||
        (idPayload && typeof idPayload.artist === 'string' && idPayload.artist.trim()) ||
        parsedInput.artist ||
        '';

    const album =
        (typeof src.album === 'string' && src.album.trim()) ||
        (src.album && typeof src.album.name === 'string' && src.album.name.trim()) ||
        '';

    const duration =
        (src.duration !== undefined && src.duration !== null && String(src.duration).trim()) ||
        (typeof src.duration_ms === 'number' && String(Math.round(src.duration_ms / 1000))) ||
        (idPayload && idPayload.duration !== undefined && idPayload.duration !== null && String(idPayload.duration).trim()) ||
        parsedInput.duration ||
        '';

    const thumbnail =
        (typeof src.thumbnail === 'string' && src.thumbnail.trim()) ||
        (typeof src.cover === 'string' && src.cover.trim()) ||
        (typeof src.image === 'string' && src.image.trim()) ||
        (src.album &&
            Array.isArray(src.album.images) &&
            src.album.images[0] &&
            typeof src.album.images[0].url === 'string' &&
            src.album.images[0].url.trim()) ||
        '';

    const previewUrl = typeof src.previewUrl === 'string' && src.previewUrl.trim()
        ? src.previewUrl.trim()
        : '';

    const quality =
        (downloadPayload && typeof downloadPayload.quality === 'string' && downloadPayload.quality.trim()) ||
        (downloadPayload && typeof downloadPayload.bitrate === 'string' && downloadPayload.bitrate.trim()) ||
        (downloadPayload && typeof downloadPayload.format === 'string' && downloadPayload.format.trim().toUpperCase()) ||
        '320kbps MP3';

    return {
        id: (typeof src.id === 'string' && src.id.trim()) || parsedInput.spotifyId || parsedInput.raw || '',
        spotifyUrl: parsedInput.spotifyUrl || '',
        title,
        artist,
        album,
        duration,
        thumbnail,
        previewUrl,
        quality,
        videoId: videoId || extractVideoId(downloadPayload) || ''
    };
}

async function scrape(input) {
    try {
        const parsed = normalizeInput(input);
        if (!parsed.raw) {
            return {
                ok: false,
                source: SPOTSAVER_BASE,
                input,
                status: 400,
                error: 'Input URL atau ID item tidak boleh kosong',
                responseData: null
            };
        }

        let spotifyInfo = null;
        if (parsed.spotifyId || parsed.spotifyUrl) {
            const queryParam = parsed.spotifyUrl
                ? `url=${encodeURIComponent(parsed.spotifyUrl)}`
                : `id=${encodeURIComponent(parsed.spotifyId)}`;

            const spotifyRes = await requestWithCf(headers =>
                httpRequest(`${SPOTSAVER_BASE}/api/spotify/?${queryParam}`, {
                    headers,
                    timeout: 20000
                })
            );

            if (isChallengePage(spotifyRes.data, spotifyRes.status)) {
                return {
                    ok: false,
                    source: `${SPOTSAVER_BASE}/api/spotify/`,
                    input,
                    status: spotifyRes.status || 503,
                    error: loadCloudflareHelper()
                        ? 'Terhalang challenge Cloudflare saat mengambil metadata Spotify'
                        : 'Terhalang challenge Cloudflare dan file ./cloudflare.cjs tidak ditemukan',
                    responseData: typeof spotifyRes.data === 'string' ? spotifyRes.data.slice(0, 500) : spotifyRes.data
                };
            }

            if (spotifyRes.status < 400 && spotifyRes.data && typeof spotifyRes.data === 'object') {
                spotifyInfo = spotifyRes.data;
            }
        }

        const metaSeed = extractMetadata(spotifyInfo, null, null, parsed, '');
        const titleForLookup = metaSeed.title || (!parsed.spotifyUrl ? parsed.raw : '');
        const artistForLookup = metaSeed.artist;
        const durationForLookup = metaSeed.duration;

        let idInfo = null;
        if (titleForLookup) {
            const idRes = await requestWithCf(headers =>
                httpRequest(`${SPOTSAVER_BASE}/api/get-id/`, {
                    method: 'POST',
                    headers: {
                        ...headers,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        title: titleForLookup,
                        artist: artistForLookup,
                        duration: durationForLookup
                    }),
                    timeout: 20000
                })
            );

            if (isChallengePage(idRes.data, idRes.status)) {
                return {
                    ok: false,
                    source: `${SPOTSAVER_BASE}/api/get-id/`,
                    input,
                    status: idRes.status || 503,
                    error: loadCloudflareHelper()
                        ? 'Terhalang challenge Cloudflare saat memetakan video ID'
                        : 'Terhalang challenge Cloudflare dan file ./cloudflare.cjs tidak ditemukan',
                    responseData: typeof idRes.data === 'string' ? idRes.data.slice(0, 500) : idRes.data
                };
            }

            if (idRes.status < 400 && idRes.data && typeof idRes.data === 'object') {
                idInfo = idRes.data;
            }
        }

        const candidateIds = extractCandidateIds(idInfo);
        const videoId = extractVideoId(idInfo) || candidateIds[0] || extractVideoId(spotifyInfo);

        if (!videoId) {
            return {
                ok: false,
                source: `${SPOTSAVER_BASE}/api/get-id/`,
                input,
                status: 404,
                error: 'Video ID yang valid tidak ditemukan dari /api/get-id/',
                responseData: {
                    spotify: spotifyInfo,
                    getId: idInfo
                }
            };
        }

        const dlRes = await requestWithCf(headers =>
            httpRequest(`${SPOTSAVER_BASE}/api/download/`, {
                method: 'POST',
                headers: {
                    ...headers,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    videoId,
                    candidateIds,
                    format: 'mp3',
                    title: titleForLookup,
                    artist: artistForLookup,
                    url: parsed.spotifyUrl || undefined
                }),
                timeout: 25000
            })
        );

        const status = dlRes.status || 200;
        if (isChallengePage(dlRes.data, status)) {
            return {
                ok: false,
                source: `${SPOTSAVER_BASE}/api/download/`,
                input,
                status,
                error: loadCloudflareHelper()
                    ? `Terhalang challenge Cloudflare saat mengambil tautan unduhan (status ${status})`
                    : `Terhalang challenge Cloudflare (status ${status}) dan file ./cloudflare.cjs tidak ditemukan`,
                responseData: dlRes.data || null
            };
        }

        if (status >= 400) {
            return {
                ok: false,
                source: `${SPOTSAVER_BASE}/api/download/`,
                input,
                status,
                error: `Gagal mengambil tautan unduhan dari SpotSaver (status ${status})`,
                responseData: dlRes.data || null
            };
        }

        const downloadInfo = dlRes.data && typeof dlRes.data === 'object' ? dlRes.data : {};
        const metadata = extractMetadata(spotifyInfo, idInfo, downloadInfo, parsed, videoId);
        const directDownloadUrl = pickBestDownloadUrl(downloadInfo);
        const proxyDownloadUrl = directDownloadUrl
            ? `${SPOTSAVER_BASE}/api/download/?url=${encodeURIComponent(directDownloadUrl)}&name=${encodeURIComponent(
                `${metadata.artist ? `${metadata.artist} - ` : ''}${metadata.title || 'track'}`
            )}&ext=mp3`
            : '';
        const downloadUrl = directDownloadUrl || proxyDownloadUrl;

        if (!downloadUrl) {
            return {
                ok: false,
                source: `${SPOTSAVER_BASE}/api/download/`,
                input,
                status: 404,
                error: 'Tautan unduhan audio/MP3 tidak ditemukan pada respons /api/download/',
                responseData: {
                    spotify: spotifyInfo,
                    getId: idInfo,
                    download: downloadInfo
                }
            };
        }

        const resultPayload = {
            ...metadata,
            downloadUrl,
            directDownloadUrl,
            proxyDownloadUrl
        };

        return {
            ok: true,
            source: `${SPOTSAVER_BASE}/api/download/`,
            input,
            status,
            data: resultPayload,
            result: resultPayload,
            media: [
                {
                    type: 'audio',
                    format: 'mp3',
                    quality: metadata.quality,
                    url: downloadUrl,
                    title: metadata.title,
                    artist: metadata.artist
                }
            ]
        };
    } catch (err) {
        return {
            ok: false,
            source: SPOTSAVER_BASE,
            input,
            status: err && err.response ? err.response.status : 500,
            error: err && err.message ? err.message : 'Terjadi kesalahan saat mengambil data downloader',
            responseData: err && err.response ? err.response.data : null
        };
    }
}

async function downloadToFile(dlData, targetDir = DOWNLOAD_DIR, timeoutMs = 120000) {
    const urls = [dlData.directDownloadUrl, dlData.proxyDownloadUrl, dlData.downloadUrl]
        .filter((u, idx, arr) => typeof u === 'string' && u.startsWith('http') && arr.indexOf(u) === idx);

    if (!urls.length) {
        throw new Error('Tidak ada URL unduhan yang tersedia.');
    }

    fs.mkdirSync(targetDir, { recursive: true });
    const baseName = sanitizeFilename(
        [dlData.artist, dlData.title].filter(Boolean).join(' - ') || dlData.id || 'spotify-track'
    );
    const outputPath = path.join(targetDir, `${baseName}.mp3`);
    let lastError = null;

    for (const url of urls) {
        try {
            let headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                Accept: '*/*',
                Referer: `${SPOTSAVER_BASE}/`
            };

            if (url.startsWith(SPOTSAVER_BASE)) {
                const session = await createSession(false);
                headers = { ...session.headers, Accept: '*/*' };
            }

            const res = await fetch(url, {
                headers,
                redirect: 'follow',
                signal: AbortSignal.timeout(timeoutMs)
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            const contentType = String(res.headers.get('content-type') || '').toLowerCase();
            if (contentType.includes('text/html') || contentType.includes('application/json')) {
                throw new Error(`Respons bukan file audio (${contentType})`);
            }

            const buffer = Buffer.from(await res.arrayBuffer());
            if (buffer.length < 10240) {
                throw new Error(`Ukuran file terlalu kecil (${buffer.length} byte)`);
            }

            await fs.promises.writeFile(outputPath, buffer);
            return {
                path: outputPath,
                filename: path.basename(outputPath),
                sizeBytes: buffer.length,
                size: formatSize(buffer.length),
                sourceUrl: url
            };
        } catch (err) {
            lastError = err;
        }
    }

    throw lastError || new Error('Gagal mengunduh file MP3.');
}

async function play(input, options = {}) {
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};
    let spotifyMeta = options.prefetchedMeta || null;
    const rawInput = String(input || '').trim();

    if (!rawInput) {
        const err = new Error('Judul lagu / artis / URL Spotify tidak boleh kosong.');
        err.statusCode = 400;
        throw err;
    }

    if (!spotifyMeta && isSpotifyInput(rawInput)) {
        const parsed = parseSpotifyInput(rawInput, /^[A-Za-z0-9]{22}$/.test(rawInput) ? 'track' : undefined);
        if (parsed.type !== 'track') {
            onProgress('PARSE', `URL bertipe ${parsed.type}, mengambil detail metadata`, '◎');
            const detailRes = await detail(rawInput, { type: parsed.type });
            if (!detailRes.status) {
                const err = new Error(detailRes.message);
                err.statusCode = 500;
                throw err;
            }
            return { mode: 'detail', data: detailRes.result };
        }

        onProgress('SCRAPE', 'Mengambil metadata track dari Spotify & SpotubeDL...', '◎');
        const metaRes = await track(`https://open.spotify.com/track/${parsed.id}`);
        if (metaRes.status) {
            spotifyMeta = metaRes.result;
            onProgress('PARSE', `Metadata: ${spotifyMeta.name || parsed.id}`, '✓');
        } else {
            onProgress('ERROR', `Metadata gagal: ${metaRes.message}`, '✗');
        }
    } else if (!spotifyMeta && !options.skipSpotifySearch) {
        onProgress('SCRAPE', 'Mencari metadata track di SpotubeDL...', '◎');
        const searchRes = await search(rawInput, { type: 'track', limit: 1 });
        if (searchRes.status && searchRes.result.tracks.length) {
            spotifyMeta = searchRes.result.tracks[0];
            onProgress('PARSE', `Metadata: ${spotifyMeta.name || rawInput}`, '✓');
        } else if (!searchRes.status) {
            onProgress('ERROR', `SpotubeDL gagal: ${searchRes.message}`, '✗');
        }
    }

    const metaArtist = spotifyMeta && Array.isArray(spotifyMeta.artists)
        ? spotifyMeta.artists.map(a => a.name).filter(Boolean).join(', ')
        : '';
    const metaDurationSec = spotifyMeta && spotifyMeta.durationMs
        ? String(Math.round(spotifyMeta.durationMs / 1000))
        : '';

    const dlInput = spotifyMeta
        ? {
            url: spotifyMeta.url || rawInput,
            id: spotifyMeta.id || '',
            title: spotifyMeta.name || '',
            artist: metaArtist,
            duration: metaDurationSec
        }
        : rawInput;

    onProgress('SCRAPE', 'Mengambil tautan MP3 320kbps dari SpotSaver...', '◎');
    const dlRes = await scrape(dlInput);
    if (!dlRes.ok) {
        const err = new Error(dlRes.error || 'Gagal mengambil tautan download.');
        err.statusCode = dlRes.status || 500;
        throw err;
    }

    const dlData = dlRes.data;
    onProgress('PARSE', `Download siap (${dlData.videoId} | ${dlData.quality})`, '✓');

    const title = spotifyMeta?.name || dlData.title || rawInput;
    const artistName = metaArtist || dlData.artist || '';
    const durationSec = parseDurationToSeconds(metaDurationSec || dlData.duration);
    const albumName = spotifyMeta?.album?.name || dlData.album || null;

    let lyricData = null;
    if (options.includeLyrics !== false && title) {
        onProgress('SCRAPE', 'Mencari lirik plain & synced di LRCLIB...', '◎');
        const lyricQuery = artistName ? `${title} - ${artistName}` : title;
        const lyricRes = await lyrics(lyricQuery, {
            trackName: title,
            artistName,
            albumName: albumName || '',
            duration: durationSec
        });
        if (lyricRes.status) {
            lyricData = lyricRes.result;
            const kind = lyricData.syncedLyrics ? 'synced + plain' : (lyricData.plainLyrics ? 'plain' : 'instrumental');
            onProgress('PARSE', `Lirik dimuat dari LRCLIB (${kind})`, '✓');
        } else {
            onProgress('PARSE', 'Lirik tidak ditemukan di LRCLIB', '◎');
        }
    }

    let savedFile = null;
    if (options.saveFile) {
        onProgress('DL', 'Menyimpan file MP3 ke folder downloads...', '◎');
        savedFile = await downloadToFile(dlData, options.downloadDir || DOWNLOAD_DIR);
        onProgress('PARSE', `Tersimpan: ${savedFile.filename} (${savedFile.size})`, '✓');
    }

    const finalId = spotifyMeta?.id || (extractSpotifyId(dlData.id) ? dlData.id : null);
    const finalArtist = artistName || lyricData?.artistName || null;
    const finalArtists = (Array.isArray(spotifyMeta?.artists) && spotifyMeta.artists.length)
        ? spotifyMeta.artists
        : (finalArtist
            ? finalArtist.split(/\s*,\s*/).filter(Boolean).map(name => ({ id: null, name, url: null }))
            : []);
    const finalAlbum = (spotifyMeta?.album && spotifyMeta.album.name)
        ? spotifyMeta.album
        : ((albumName || lyricData?.albumName)
            ? {
                id: spotifyMeta?.album?.id || null,
                name: albumName || lyricData.albumName,
                releaseDate: spotifyMeta?.album?.releaseDate || null,
                totalTracks: spotifyMeta?.album?.totalTracks ?? null,
                url: spotifyMeta?.album?.url || null
            }
            : null);
    const finalDurationSec = durationSec
        ?? (typeof lyricData?.duration === 'number' ? Math.round(lyricData.duration) : null);

    const usedLrclibMeta = Boolean(
        lyricData &&
        (
            (!artistName && lyricData.artistName) ||
            (!albumName && lyricData.albumName) ||
            (durationSec === null && typeof lyricData.duration === 'number')
        )
    );
    const metadataSources = [spotifyMeta?.source || 'spotsaver'];
    if (usedLrclibMeta) {
        metadataSources.push('lrclib');
    }

    return {
        mode: 'play',
        data: {
            id: finalId,
            spotifyUrl: spotifyMeta?.url || dlData.spotifyUrl || null,
            uri: spotifyMeta?.uri || null,
            title,
            artist: finalArtist,
            artists: finalArtists,
            album: finalAlbum,
            durationSeconds: finalDurationSec,
            duration: finalDurationSec !== null ? formatClock(finalDurationSec) : null,
            explicit: spotifyMeta?.explicit ?? null,
            popularity: spotifyMeta?.popularity ?? null,
            cover: spotifyMeta?.cover || dlData.thumbnail || null,
            previewUrl: spotifyMeta?.previewUrl || dlData.previewUrl || null,
            metadataSource: metadataSources.join(' + '),
            downloader: {
                source: dlRes.source,
                videoId: dlData.videoId,
                quality: dlData.quality,
                downloadUrl: dlData.downloadUrl,
                directDownloadUrl: dlData.directDownloadUrl,
                proxyDownloadUrl: dlData.proxyDownloadUrl,
                savedFile
            },
            lyrics: lyricData
        }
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
        showHeader('SPOTIFY PLAY');
        writeLog('INIT', 'Spotify Play initialized', '✓');
        console.log('');

        showDivider('MENU');
        console.log('');

        const menuEntries = Object.entries(MAIN_MENU);
        const colWidth = 16;

        for (let i = 0; i < menuEntries.length; i += 2) {
            const left = menuEntries[i];
            const right = menuEntries[i + 1];
            let row = ` ${UI.dim('[')}${UI.cyan(left[0])}${UI.dim(']')} ${UI.white(left[1].padEnd(colWidth, ' '))}`;

            if (right) {
                row += ` ${UI.dim('[')}${UI.cyan(right[0])}${UI.dim(']')} ${UI.white(right[1])}`;
            }

            console.log(row);
        }

        console.log('');
        showDivider();
        console.log('');
        const menuRaw = await askInput('Select Menu (1-8, Enter: 1)');
        const menuKey = menuRaw ? menuRaw.replace(/^0+(?=\d)/, '') : '1';
        const chosenMenu = MAIN_MENU[menuKey];

        if (!chosenMenu) {
            const err = new Error('Pilihan menu tidak tersedia. Pilih nomor 1 sampai 8.');
            err.statusCode = 400;
            throw err;
        }

        console.log('');
        let responseSource = SOURCE;
        let responseData = null;

        if (menuKey === '1') {
            const query = await askInput('Masukan Judul lagu / URL Spotify');
            if (!query) {
                const err = new Error('Input tidak boleh kosong.');
                err.statusCode = 400;
                throw err;
            }

            let targetInput = query;
            let prefetchedMeta = null;
            let searchedSpotify = false;

            if (!isSpotifyInput(query)) {
                searchedSpotify = true;
                console.log('');
                writeLog('SCRAPE', `Mencari "${query}" di SpotubeDL...`, '◎');
                const searchRes = await search(query, { type: 'track', limit: 5 });
                if (searchRes.status && searchRes.result.tracks.length) {
                    const list = searchRes.result.tracks;
                    console.log('');
                    showDivider('HASIL PENCARIAN');
                    console.log('');
                    list.forEach((item, idx) => {
                        const artistStr = item.artists.map(a => a.name).filter(Boolean).join(', ');
                        const durStr = item.durationMs ? formatClock(item.durationMs / 1000) : '--:--';
                        console.log(
                            ` ${UI.dim('[')}${UI.cyan(String(idx + 1))}${UI.dim(']')} ${UI.white(item.name || '-')} ${UI.dim('-')} ${UI.gray(artistStr || '-')} ${UI.dim(`(${durStr})`)}`
                        );
                    });
                    console.log('');
                    showDivider();
                    console.log('');
                    const pickRaw = await askInput(`Pilih lagu (1-${list.length}, Enter: 1)`);
                    const pickIdx = pickRaw ? Number(pickRaw) - 1 : 0;
                    if (!Number.isInteger(pickIdx) || pickIdx < 0 || pickIdx >= list.length) {
                        const err = new Error('Nomor pilihan lagu tidak valid.');
                        err.statusCode = 400;
                        throw err;
                    }
                    prefetchedMeta = list[pickIdx];
                    const pickedArtists = prefetchedMeta.artists.map(a => a.name).filter(Boolean).join(', ');
                    targetInput = prefetchedMeta.url || [prefetchedMeta.name, pickedArtists].filter(Boolean).join(' - ') || query;
                } else if (!searchRes.status) {
                    writeLog('ERROR', `SpotubeDL gagal: ${searchRes.message}`, '✗');
                    writeLog('PARSE', 'Lanjut fallback via SpotSaver & LRCLIB', '◎');
                } else {
                    writeLog('PARSE', `Track "${query}" tidak ditemukan di SpotubeDL`, '◎');
                }
            }

            const saveAns = await askInput('Simpan MP3 ke folder lokal? (y/N)');
            const saveFile = /^y(es)?$/i.test(saveAns);

            console.log('');
            writeLog('INPUT', `Target: ${query}`, '◎');
            writeLog('INPUT', `Simpan MP3: ${saveFile ? 'Ya (./downloads)' : 'Tidak'}`, '◎');
            console.log('');

            const played = await play(targetInput, {
                prefetchedMeta,
                saveFile,
                skipSpotifySearch: searchedSpotify,
                onProgress: (tag, msg, sym) => writeLog(tag, msg, sym)
            });
            responseData = played.data;
        } else if (menuKey === '2') {
            const query = await askInput('Query pencarian');
            if (!query) {
                const err = new Error('Query pencarian tidak boleh kosong.');
                err.statusCode = 400;
                throw err;
            }
            const typeInput = (await askInput('Tipe (all/track/album/artist/playlist, Enter: all)')).toLowerCase() || 'all';
            const limitRaw = await askInput('Limit (1-50, Enter: 10)');
            const limit = limitRaw ? Number(limitRaw) : 10;

            console.log('');
            writeLog('SCRAPE', `Mencari "${query}" (${typeInput}) di SpotubeDL...`, '◎');
            const res = await search(query, { type: typeInput, limit });
            if (!res.status) {
                const err = new Error(res.message);
                err.statusCode = 400;
                throw err;
            }
            responseSource = `${SPOTUBEDL_BASE}/`;
            responseData = res.result;
            writeLog('PARSE', 'Hasil metadata berhasil diambil', '✓');
        } else if (menuKey === '3') {
            const input = await askInput('Masukan URL / ID Spotify');
            if (!input) {
                const err = new Error('URL / URI / ID Spotify tidak boleh kosong.');
                err.statusCode = 400;
                throw err;
            }
            let typeOpt;
            if (/^[A-Za-z0-9]{22}$/.test(input)) {
                typeOpt = (await askInput('Tipe ID (track/album/artist/playlist, Enter: track)')).toLowerCase() || 'track';
            }

            console.log('');
            writeLog('SCRAPE', 'Mengambil detail Spotify...', '◎');
            const res = await detail(input, typeOpt ? { type: typeOpt } : {});
            if (!res.status) {
                const err = new Error(res.message);
                err.statusCode = 400;
                throw err;
            }
            responseData = res.result;
            writeLog('PARSE', `Detail dimuat dari ${res.result.source}`, '✓');
        } else if (menuKey === '4') {
            const query = await askInput('Masukan Judul lagu (atau Judul - Artis)');
            if (!query) {
                const err = new Error('Judul lagu tidak boleh kosong.');
                err.statusCode = 400;
                throw err;
            }
            const artistInput = await askInput('Nama artis (opsional, Enter: lewati)');

            console.log('');
            writeLog('SCRAPE', `Mencari lirik "${query}" di LRCLIB...`, '◎');
            const res = await searchLyrics(query, {
                artistName: artistInput,
                limit: 5
            });
            if (!res.status) {
                const err = new Error(res.message);
                err.statusCode = 404;
                throw err;
            }
            responseSource = 'https://lrclib.net/';
            const list = res.result.items;
            if (!list.length) {
                const err = new Error('Lirik tidak ditemukan di LRCLIB.');
                err.statusCode = 404;
                throw err;
            }

            console.log('');
            showDivider('HASIL LIRIK');
            console.log('');
            list.forEach((item, idx) => {
                const syncTag = item.syncedLyrics ? 'SYNCED' : (item.plainLyrics ? 'PLAIN' : 'INST');
                const durStr = typeof item.duration === 'number' ? formatClock(item.duration) : '--:--';
                console.log(
                    ` ${UI.dim('[')}${UI.cyan(String(idx + 1))}${UI.dim(']')} ${UI.white(item.trackName || item.name || '-')} ${UI.dim('-')} ${UI.gray(item.artistName || '-')} ${UI.dim(`[${syncTag} | ${durStr}]`)}`
                );
            });
            console.log('');
            showDivider();
            console.log('');
            const pickRaw = await askInput(`Pilih lirik (1-${list.length}, Enter: 1)`);
            const pickIdx = pickRaw ? Number(pickRaw) - 1 : 0;
            if (!Number.isInteger(pickIdx) || pickIdx < 0 || pickIdx >= list.length) {
                const err = new Error('Nomor pilihan lirik tidak valid.');
                err.statusCode = 400;
                throw err;
            }
            responseData = list[pickIdx];
            writeLog('PARSE', `Lirik dipilih (ID: ${responseData.id || '-'})`, '✓');
        } else if (menuKey === '5') {
            const input = await askInput('Masukan URL / ID Spotify');
            if (!input) {
                const err = new Error('Input tidak boleh kosong.');
                err.statusCode = 400;
                throw err;
            }
            const saveAns = await askInput('Simpan MP3 ke folder lokal? (y/N)');
            const saveFile = /^y(es)?$/i.test(saveAns);

            console.log('');
            writeLog('SCRAPE', 'Mengambil tautan download dari SpotSaver...', '◎');
            const dlRes = await scrape(input);
            if (!dlRes.ok) {
                const err = new Error(dlRes.error || 'Gagal mengambil tautan unduhan.');
                err.statusCode = dlRes.status || 500;
                throw err;
            }

            responseSource = dlRes.source;
            let savedFile = null;
            if (saveFile) {
                writeLog('DL', 'Menyimpan file MP3 ke folder downloads...', '◎');
                savedFile = await downloadToFile(dlRes.data, DOWNLOAD_DIR);
                writeLog('PARSE', `Tersimpan: ${savedFile.filename} (${savedFile.size})`, '✓');
            }

            responseData = {
                ...dlRes.data,
                savedFile,
                media: dlRes.media
            };
            writeLog('PARSE', `Tautan MP3 siap (${dlRes.data.videoId})`, '✓');
        } else if (menuKey === '6' || menuKey === '7' || menuKey === '8') {
            const entityMap = {
                '6': { type: 'artist', label: 'Artist', prompt: 'Masukan Nama / URL / ID Artist' },
                '7': { type: 'album', label: 'Album', prompt: 'Masukan Nama / URL / ID Album' },
                '8': { type: 'playlist', label: 'Playlist', prompt: 'Masukan Nama / URL / ID Playlist' }
            };
            const target = entityMap[menuKey];
            const query = await askInput(target.prompt);

            if (!query) {
                const err = new Error('Input tidak boleh kosong.');
                err.statusCode = 400;
                throw err;
            }

            if (isSpotifyInput(query)) {
                console.log('');
                writeLog('SCRAPE', `Mengambil detail ${target.label.toLowerCase()} Spotify...`, '◎');
                const res = await detail(query, { type: target.type });
                if (!res.status) {
                    const err = new Error(res.message);
                    err.statusCode = 400;
                    throw err;
                }
                responseData = res.result;
                writeLog('PARSE', `Detail ${target.label.toLowerCase()} dimuat dari ${res.result.source}`, '✓');
            } else {
                console.log('');
                writeLog('SCRAPE', `Mencari ${target.label.toLowerCase()} "${query}" di SpotubeDL...`, '◎');
                const searchRes = await search(query, { type: target.type, limit: 5 });
                if (!searchRes.status) {
                    const err = new Error(searchRes.message);
                    err.statusCode = 400;
                    throw err;
                }

                const list = searchRes.result[`${target.type}s`] || [];
                if (!list.length) {
                    const err = new Error(`${target.label} "${query}" tidak ditemukan di SpotubeDL.`);
                    err.statusCode = 404;
                    throw err;
                }

                console.log('');
                showDivider(`HASIL ${target.label.toUpperCase()}`);
                console.log('');
                list.forEach((item, idx) => {
                    console.log(` ${UI.dim('[')}${UI.cyan(String(idx + 1))}${UI.dim(']')} ${formatEntitySummary(item, target.type)}`);
                });
                console.log('');
                showDivider();
                console.log('');

                const pickRaw = await askInput(`Pilih ${target.label.toLowerCase()} (1-${list.length}, Enter: 1)`);
                const pickIdx = pickRaw ? Number(pickRaw) - 1 : 0;
                if (!Number.isInteger(pickIdx) || pickIdx < 0 || pickIdx >= list.length) {
                    const err = new Error(`Nomor pilihan ${target.label.toLowerCase()} tidak valid.`);
                    err.statusCode = 400;
                    throw err;
                }

                const picked = list[pickIdx];
                const targetRef = (picked.url && isSpotifyInput(picked.url))
                    ? picked.url
                    : (picked.id && /^[A-Za-z0-9]{22}$/.test(String(picked.id)) ? String(picked.id) : '');

                if (targetRef) {
                    console.log('');
                    writeLog('SCRAPE', `Mengambil detail lengkap ${target.label.toLowerCase()}...`, '◎');
                    const detailRes = await detail(targetRef, { type: target.type, skipEnrich: true });
                    if (detailRes.status) {
                        responseData = mergeEntityData(detailRes.result, picked);
                        writeLog('PARSE', `Detail dimuat dari ${responseData.source}`, '✓');
                    } else {
                        responseSource = `${SPOTUBEDL_BASE}/`;
                        responseData = picked;
                        writeLog('ERROR', `Detail Embed gagal: ${detailRes.message}`, '✗');
                        writeLog('PARSE', 'Menggunakan metadata hasil SpotubeDL', '◎');
                    }
                } else {
                    responseSource = `${SPOTUBEDL_BASE}/`;
                    responseData = picked;
                    writeLog('PARSE', `Metadata ${target.label.toLowerCase()} dimuat dari SpotubeDL`, '✓');
                }
            }
        }

        const elapsed = Date.now() - startedAt;

        console.log('');
        writeLog('RESULT', `Selesai dalam ${elapsed} ms`, '✓');
        console.log('');

        console.log(UI.dim('[ ') + UI.white('RESPONSE API') + UI.dim(' ]'));
        console.log(JSON.stringify({
            creator: CREATOR,
            status: 200,
            source: responseSource,
            data: responseData
        }, null, 4));
        console.log('');
    } catch (error) {
        console.log('');
        writeLog('ERROR', error.message || 'Terjadi kesalahan', '✗');
        console.log('');

        console.log(UI.dim('[ ') + UI.white('RESPONSE API') + UI.dim(' ]'));
        console.log(JSON.stringify({
            creator: CREATOR,
            status: error.statusCode || error.response?.status || 500,
            source: SOURCE,
            error: error.message || 'Terjadi kesalahan'
        }, null, 4));
        console.log('');

        process.exitCode = 1;
    } finally {
        rl.close();
    }
})();
EOF

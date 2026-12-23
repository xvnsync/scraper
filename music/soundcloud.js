/*
 * Judul: SoundCloud
 * Base URL: https://soundcloud.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Home, search, stalker, playlist, album, track, stream, charts, genres, dan lyrics SoundCloud.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const API = 'https://api-v2.soundcloud.com';
let cachedClientId = null;

async function getClientId() {
    if (cachedClientId) return cachedClientId;
    const html = await (await fetch('https://soundcloud.com/', {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(20000)
    })).text();
    const scripts = [...html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
    for (const script of scripts) {
        const text = await (await fetch(script, { signal: AbortSignal.timeout(20000) })).text();
        const match = text.match(/client_id\s*[:=]\s*"([A-Za-z0-9]{20,})"/);
        if (match) {
            cachedClientId = match[1];
            return cachedClientId;
        }
    }
    throw new Error('client_id tidak ditemukan');
}

async function api(path, params = {}) {
    const clientId = await getClientId();
    const query = new URLSearchParams({ ...params, client_id: clientId });
    const response = await fetch(`${API}${path}?${query}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
    return response.json();
}

function formatTrack(track) {
    return {
        id: track.id,
        title: track.title,
        artist: track.user ? track.user.username : null,
        duration: track.duration,
        genre: track.genre,
        plays: track.playback_count,
        likes: track.likes_count,
        artwork: track.artwork_url,
        url: track.permalink_url,
        downloadable: Boolean(track.downloadable),
        streamable: Boolean(track.streamable)
    };
}

function formatUser(user) {
    return {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        avatar: user.avatar_url,
        followers: user.followers_count,
        following: user.followings_count,
        tracks: user.track_count,
        playlists: user.playlist_count,
        city: user.city,
        country: user.country_code,
        verified: Boolean(user.verified),
        url: user.permalink_url
    };
}

function formatPlaylist(playlist) {
    return {
        id: playlist.id,
        title: playlist.title,
        artist: playlist.user ? playlist.user.username : null,
        trackCount: playlist.track_count,
        duration: playlist.duration,
        artwork: playlist.artwork_url,
        url: playlist.permalink_url,
        tracks: Array.isArray(playlist.tracks) ? playlist.tracks.filter((t) => t.title).map(formatTrack) : []
    };
}

async function home(limit = 10) {
    try {
        const data = await api('/mixed-selections', { limit });
        return {
            creator,
            status: true,
            result: data.collection.map((item) => ({
                title: item.title,
                tracks: ((item.tracks && item.tracks.collection) || []).map(formatTrack)
            }))
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function search(query, type = 'tracks', limit = 10) {
    try {
        if (!query) throw new Error('Query wajib diisi');
        const data = await api(`/search/${type}`, { q: query, limit });
        const formatter = type === 'users' ? formatUser : type === 'tracks' ? formatTrack : formatPlaylist;
        return { creator, status: true, result: { total: data.total_results, items: data.collection.map(formatter) } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function resolve(url) {
    return api('/resolve', { url });
}

async function stalker(username) {
    try {
        const clean = String(username).replace(/^@/, '').trim();
        const user = await resolve(`https://soundcloud.com/${clean}`);
        const tracks = await api(`/users/${user.id}/tracks`, { limit: 10 });
        return {
            creator,
            status: true,
            result: { ...formatUser(user), topTracks: tracks.collection.map(formatTrack) }
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function track(url) {
    try {
        const data = await resolve(url);
        return { creator, status: true, result: formatTrack(data) };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function playlist(url) {
    try {
        const data = await resolve(url);
        return { creator, status: true, result: formatPlaylist(data) };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function album(query, limit = 10) {
    return search(query, 'albums', limit);
}

async function stream(url) {
    try {
        const data = await resolve(url);
        const transcodings = (data.media && data.media.transcodings) || [];
        const progressive = transcodings.find((t) => t.format && t.format.protocol === 'progressive') || transcodings[0];
        if (!progressive) throw new Error('Stream tidak tersedia');
        const clientId = await getClientId();
        const response = await fetch(`${progressive.url}?client_id=${clientId}`, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(20000)
        });
        const json = await response.json();
        return {
            creator,
            status: true,
            result: { title: data.title, artist: data.user.username, streamUrl: json.url, downloadable: Boolean(data.downloadable) }
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function charts(genre = 'all-music', limit = 10) {
    try {
        const data = await api('/search/tracks', { q: genre, limit, 'filter.genre_or_tag': genre });
        return { creator, status: true, result: data.collection.map(formatTrack) };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function genres() {
    return {
        creator,
        status: true,
        result: ['all-music', 'electronic', 'hip-hop', 'pop', 'rock', 'jazz', 'classical', 'lofi', 'ambient', 'dance', 'metal', 'folk', 'reggae', 'latin', 'country']
    };
}

async function lyrics(title, artist) {
    try {
        const query = new URLSearchParams({ track_name: title, artist_name: artist });
        const response = await fetch(`https://lrclib.net/api/get?${query}`, { signal: AbortSignal.timeout(20000) });
        if (!response.ok) throw new Error('Lyrics tidak ditemukan');
        const data = await response.json();
        return { creator, status: true, result: { title: data.trackName, artist: data.artistName, plainLyrics: data.plainLyrics, syncedLyrics: data.syncedLyrics } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function download(url) {
    try {
        const data = await resolve(url);
        if (!data.downloadable) {
            return { creator, status: false, message: 'Track ini tidak diizinkan untuk didownload oleh artist-nya' };
        }
        const clientId = await getClientId();
        const response = await fetch(`${API}/tracks/${data.id}/download?client_id=${clientId}`, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(20000)
        });
        const text = await response.text();
        const json = text ? JSON.parse(text) : {};
        const downloadUrl = json.redirectUri || json.url;
        if (!downloadUrl) return { creator, status: false, message: 'Download tidak tersedia untuk track ini' };
        return { creator, status: true, result: { title: data.title, downloadUrl } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== SoundCloud ===');
    console.log('1. Home');
    console.log('2. Search Track');
    console.log('3. Search User');
    console.log('4. Stalker');
    console.log('5. Track Detail');
    console.log('6. Playlist / Album');
    console.log('7. Stream');
    console.log('8. Charts / Genres');
    console.log('9. Lyrics');
    console.log('10. Download');
    const choice = (await ask(rl, '\nPilih menu: ')).trim();
    let result;
    if (choice === '1') result = await home();
    else if (choice === '2') result = await search(await ask(rl, 'Query: '), 'tracks');
    else if (choice === '3') result = await search(await ask(rl, 'Query: '), 'users');
    else if (choice === '4') result = await stalker(await ask(rl, 'Username: '));
    else if (choice === '5') result = await track(await ask(rl, 'URL track: '));
    else if (choice === '6') result = await playlist(await ask(rl, 'URL playlist/album: '));
    else if (choice === '7') result = await stream(await ask(rl, 'URL track: '));
    else if (choice === '8') result = await charts(await ask(rl, 'Genre: '));
    else if (choice === '9') result = await lyrics(await ask(rl, 'Judul: '), await ask(rl, 'Artist: '));
    else if (choice === '10') result = await download(await ask(rl, 'URL track: '));
    else result = { creator, status: false, message: 'Menu tidak valid' };
    console.log(JSON.stringify(result, null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    home,
    search,
    stalker,
    playlist,
    album,
    track,
    stream,
    charts,
    genres,
    lyrics,
    download
};

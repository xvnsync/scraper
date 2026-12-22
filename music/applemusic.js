/**
 * Judul: Apple Music Scraper
 * Base URL: https://music.apple.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Search, detail track, album, artist, top songs, preview, dan lyrics Apple Music.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

"use strict";

const creator = "XvnSynC - t.me/luyatiem";
const SEARCH_URL = "https://itunes.apple.com/search";
const LOOKUP_URL = "https://itunes.apple.com/lookup";
const LYRICS_URL = "https://lrclib.net/api/search";

function artwork(url) {
    return url ? String(url).replace("100x100", "600x600") : null;
}

function mapSong(item) {
    return {
        type: "song",
        id: item.trackId || null,
        title: item.trackName || "",
        artist: item.artistName || "",
        artistId: item.artistId || null,
        album: item.collectionName || "",
        albumId: item.collectionId || null,
        genre: item.primaryGenreName || "",
        releaseDate: item.releaseDate || null,
        durationMs: item.trackTimeMillis || 0,
        trackNumber: item.trackNumber || null,
        discNumber: item.discNumber || null,
        explicit: item.trackExplicitness === "explicit",
        artwork: artwork(item.artworkUrl100),
        previewUrl: item.previewUrl || null,
        url: item.trackViewUrl || null,
        artistUrl: item.artistViewUrl || null,
        albumUrl: item.collectionViewUrl || null
    };
}

function mapAlbum(item) {
    return {
        type: "album",
        id: item.collectionId || null,
        title: item.collectionName || "",
        artist: item.artistName || "",
        artistId: item.artistId || null,
        genre: item.primaryGenreName || "",
        releaseDate: item.releaseDate || null,
        trackCount: item.trackCount || 0,
        explicit: item.collectionExplicitness === "explicit",
        artwork: artwork(item.artworkUrl100),
        url: item.collectionViewUrl || null,
        artistUrl: item.artistViewUrl || null
    };
}

function mapArtist(item) {
    return {
        type: "artist",
        id: item.artistId || null,
        name: item.artistName || "",
        genre: item.primaryGenreName || "",
        url: item.artistViewUrl || null
    };
}

function mapItem(item) {
    if (item.wrapperType === "track") {
        return mapSong(item);
    }
    if (item.wrapperType === "collection") {
        return mapAlbum(item);
    }
    return mapArtist(item);
}

async function requestJson(url, timeout = 20000) {
    const response = await fetch(url, {
        headers: {
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0"
        },
        signal: AbortSignal.timeout(timeout)
    });
    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }
    return response.json();
}

function wrap(fn) {
    return async (...args) => {
        try {
            return {
                creator,
                status: true,
                result: await fn(...args)
            };
        } catch (error) {
            return {
                creator,
                status: false,
                message: error.message
            };
        }
    };
}

async function searchRaw(query, options = {}) {
    if (typeof query !== "string" || !query.trim()) {
        throw new Error("Query wajib diisi");
    }
    const type = String(options.type || "song").toLowerCase();
    const entities = {
        song: "song",
        track: "song",
        album: "album",
        artist: "musicArtist",
        all: "song,album,musicArtist"
    };
    if (!entities[type]) {
        throw new Error("Type harus song, album, artist, atau all");
    }
    const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 50);
    const url = new URL(SEARCH_URL);
    url.searchParams.set("term", query.trim());
    url.searchParams.set("media", "music");
    url.searchParams.set("entity", entities[type]);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("country", String(options.country || "ID").toUpperCase());
    const json = await requestJson(url, options.timeout);
    const items = Array.isArray(json.results) ? json.results.map(mapItem) : [];
    return {
        query: query.trim(),
        type,
        total: items.length,
        items
    };
}

async function lookupRaw(id, entity, options = {}) {
    const numericId = Number(id);
    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
        throw new Error("ID tidak valid");
    }
    const url = new URL(LOOKUP_URL);
    url.searchParams.set("id", String(numericId));
    url.searchParams.set("country", String(options.country || "ID").toUpperCase());
    if (entity) {
        url.searchParams.set("entity", entity);
    }
    if (options.limit) {
        url.searchParams.set("limit", String(Math.min(Math.max(Number(options.limit), 1), 200)));
    }
    const json = await requestJson(url, options.timeout);
    if (!Array.isArray(json.results) || !json.results.length) {
        throw new Error("Data tidak ditemukan");
    }
    return json.results;
}

async function trackRaw(id, options = {}) {
    const results = await lookupRaw(id, null, options);
    const song = results.find((item) => item.wrapperType === "track");
    if (!song) {
        throw new Error("Track tidak ditemukan");
    }
    return mapSong(song);
}

async function albumRaw(id, options = {}) {
    const results = await lookupRaw(id, "song", options);
    const album = results.find((item) => item.wrapperType === "collection");
    if (!album) {
        throw new Error("Album tidak ditemukan");
    }
    return {
        ...mapAlbum(album),
        tracks: results.filter((item) => item.wrapperType === "track").map(mapSong)
    };
}

async function artistRaw(id, options = {}) {
    const albums = await lookupRaw(id, "album", options);
    const artist = albums.find((item) => item.wrapperType === "artist");
    if (!artist) {
        throw new Error("Artist tidak ditemukan");
    }
    const songs = await lookupRaw(id, "song", { ...options, limit: options.songLimit || 25 });
    return {
        ...mapArtist(artist),
        albums: albums.filter((item) => item.wrapperType === "collection").map(mapAlbum),
        topSongs: songs.filter((item) => item.wrapperType === "track").map(mapSong)
    };
}

function parseAppleMusicUrl(input) {
    let url;
    try {
        url = new URL(String(input).trim());
    } catch {
        throw new Error("URL Apple Music tidak valid");
    }
    if (!/(^|\.)music\.apple\.com$/i.test(url.hostname)) {
        throw new Error("URL harus berasal dari music.apple.com");
    }
    const trackId = url.searchParams.get("i");
    if (trackId) {
        return { type: "song", id: trackId };
    }
    const parts = url.pathname.split("/").filter(Boolean);
    const id = parts[parts.length - 1];
    if (parts.includes("album")) {
        return { type: "album", id };
    }
    if (parts.includes("artist")) {
        return { type: "artist", id };
    }
    if (parts.includes("song")) {
        return { type: "song", id };
    }
    throw new Error("URL Apple Music tidak dikenali");
}

async function detailRaw(input, options = {}) {
    const parsed = parseAppleMusicUrl(input);
    if (parsed.type === "song") {
        return trackRaw(parsed.id, options);
    }
    if (parsed.type === "album") {
        return albumRaw(parsed.id, options);
    }
    return artistRaw(parsed.id, options);
}

async function lyricsRaw(query, options = {}) {
    let title = "";
    let artist = "";
    if (typeof query === "string" && query.trim()) {
        const parts = query.split("-").map((part) => part.trim()).filter(Boolean);
        title = parts[0] || query.trim();
        artist = parts.slice(1).join(" - ");
    } else if (query && typeof query === "object") {
        title = String(query.title || query.track || "").trim();
        artist = String(query.artist || "").trim();
    }
    if (!title) {
        throw new Error("Judul lagu wajib diisi");
    }
    const url = new URL(LYRICS_URL);
    url.searchParams.set("track_name", title);
    if (artist) {
        url.searchParams.set("artist_name", artist);
    }
    const json = await requestJson(url, options.timeout);
    if (!Array.isArray(json) || !json.length) {
        throw new Error("Lyrics tidak ditemukan");
    }
    const item = json[0];
    return {
        id: item.id || null,
        title: item.trackName || title,
        artist: item.artistName || artist,
        album: item.albumName || "",
        duration: item.duration || 0,
        instrumental: Boolean(item.instrumental),
        plainLyrics: item.plainLyrics || "",
        syncedLyrics: item.syncedLyrics || ""
    };
}

const search = wrap(searchRaw);
const track = wrap(trackRaw);
const album = wrap(albumRaw);
const artist = wrap(artistRaw);
const detail = wrap(detailRaw);
const lyrics = wrap(lyricsRaw);

module.exports = {
    search,
    track,
    song: track,
    album,
    artist,
    detail,
    lyrics,
    scrapeAppleMusic: search
};

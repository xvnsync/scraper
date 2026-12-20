/*
 * Judul : Spotify Metadata Search
 * Base URL : https://open.spotify.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper metadata musik legal untuk search track, album, artist, dan playlist, serta mengambil detail track, album, artist, dan playlist dari URL atau ID Spotify. Mendukung Spotify Web API resmi apabila SPOTIFY_CLIENT_ID dan SPOTIFY_CLIENT_SECRET tersedia, dengan fallback metadata publik iTunes Search API dan Spotify oEmbed/embed untuk detail URL. Mengembalikan cover, artist, album, durasi, tanggal rilis, genre, URL Spotify/Apple Music, dan preview resmi apabila tersedia, tanpa URL download MP3 full.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const creator = "XvnSynC - t.me/luyatiem";
const validTypes = ["track", "album", "artist", "playlist"];

function success(result) {
    return {
        creator,
        status: true,
        result
    };
}

function failure(error) {
    return {
        creator,
        status: false,
        message: error.name === "TimeoutError" ? "Request timed out" : error.message
    };
}

function validateOptions(options) {
    if (!options || typeof options !== "object" || Array.isArray(options)) {
        throw new Error("Options must be an object");
    }

    const timeout = options.timeout === undefined ? 30000 : Number(options.timeout);

    if (!Number.isInteger(timeout) || timeout < 5000 || timeout > 120000) {
        throw new Error("Timeout must be between 5000 and 120000 milliseconds");
    }

    const limit = options.limit === undefined ? 10 : Number(options.limit);

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new Error("Limit must be between 1 and 50");
    }

    const market = String(options.market || options.country || "ID").toUpperCase();

    if (!/^[A-Z]{2}$/.test(market)) {
        throw new Error("Market must be a two-letter country code");
    }

    return { timeout, limit, market };
}

async function fetchJson(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0",
            ...(options.headers || {})
        },
        signal: AbortSignal.timeout(options.timeout || 30000)
    });
    const text = await response.text();
    let data = null;

    try {
        data = JSON.parse(text);
    } catch (error) {
        data = null;
    }

    if (!response.ok) {
        throw new Error(data?.error?.message || data?.error || `Request failed with HTTP ${response.status}`);
    }

    if (!data || typeof data !== "object") {
        throw new Error("Response is not valid JSON");
    }

    return data;
}

async function getSpotifyToken(options) {
    const clientId = options.clientId || process.env.SPOTIFY_CLIENT_ID || "";
    const clientSecret = options.clientSecret || process.env.SPOTIFY_CLIENT_SECRET || "";

    if (!clientId || !clientSecret) {
        return null;
    }

    const data = await fetchJson("https://accounts.spotify.com/api/token", {
        method: "POST",
        timeout: options.timeout,
        headers: {
            "Authorization": `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: "grant_type=client_credentials"
    });

    return data.access_token || null;
}

function mapSpotifyItem(item, type) {
    if (!item) {
        return null;
    }

    const images = item.images || item.album?.images || [];

    return {
        type,
        id: item.id || null,
        name: item.name || null,
        artists: Array.isArray(item.artists) ? item.artists.map((artist) => ({
            id: artist.id || null,
            name: artist.name || null,
            url: artist.external_urls?.spotify || null
        })) : [],
        album: item.album ? {
            id: item.album.id || null,
            name: item.album.name || null,
            releaseDate: item.album.release_date || null,
            totalTracks: item.album.total_tracks ?? null,
            url: item.album.external_urls?.spotify || null
        } : null,
        cover: images[0]?.url || null,
        images: images.map((image) => image.url).filter(Boolean),
        durationMs: item.duration_ms ?? null,
        explicit: item.explicit ?? null,
        popularity: item.popularity ?? null,
        genres: item.genres || [],
        followers: item.followers?.total ?? null,
        totalTracks: item.total_tracks ?? item.tracks?.total ?? null,
        owner: item.owner ? {
            id: item.owner.id || null,
            name: item.owner.display_name || null,
            url: item.owner.external_urls?.spotify || null
        } : null,
        description: item.description || null,
        previewUrl: item.preview_url || null,
        url: item.external_urls?.spotify || (item.id ? `https://open.spotify.com/${type}/${item.id}` : null),
        uri: item.uri || null
    };
}

function artwork(url) {
    return url ? url.replace(/\/\d+x\d+bb\./, "/600x600bb.") : null;
}

function mapItunesItem(item, type) {
    if (type === "artist") {
        return {
            type,
            id: item.artistId ? String(item.artistId) : null,
            name: item.artistName || null,
            artists: [],
            album: null,
            cover: null,
            images: [],
            durationMs: null,
            explicit: null,
            popularity: null,
            genres: item.primaryGenreName ? [item.primaryGenreName] : [],
            followers: null,
            totalTracks: null,
            owner: null,
            description: null,
            previewUrl: null,
            url: item.artistViewUrl || item.artistLinkUrl || null,
            spotifySearchUrl: item.artistName ? `https://open.spotify.com/search/${encodeURIComponent(item.artistName)}` : null
        };
    }

    const isAlbum = type === "album";

    return {
        type,
        id: String(isAlbum ? item.collectionId || "" : item.trackId || "") || null,
        name: isAlbum ? item.collectionName || null : item.trackName || null,
        artists: item.artistName ? [{
            id: item.artistId ? String(item.artistId) : null,
            name: item.artistName,
            url: item.artistViewUrl || null
        }] : [],
        album: {
            id: item.collectionId ? String(item.collectionId) : null,
            name: item.collectionName || null,
            releaseDate: item.releaseDate || null,
            totalTracks: item.trackCount ?? null,
            url: item.collectionViewUrl || null
        },
        cover: artwork(item.artworkUrl100 || item.artworkUrl60 || item.artworkUrl30),
        images: [artwork(item.artworkUrl100)].filter(Boolean),
        durationMs: item.trackTimeMillis ?? null,
        explicit: isAlbum ? item.collectionExplicitness === "explicit" : item.trackExplicitness === "explicit",
        popularity: null,
        genres: item.primaryGenreName ? [item.primaryGenreName] : [],
        followers: null,
        totalTracks: item.trackCount ?? null,
        owner: null,
        description: null,
        previewUrl: item.previewUrl || null,
        url: isAlbum ? item.collectionViewUrl || null : item.trackViewUrl || null,
        spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(`${item.trackName || item.collectionName || ""} ${item.artistName || ""}`.trim())}`
    };
}

async function searchSpotifyApi(query, types, config, options) {
    const token = await getSpotifyToken({ ...options, timeout: config.timeout });

    if (!token) {
        return null;
    }

    const params = new URLSearchParams({
        q: query,
        type: types.join(","),
        limit: String(config.limit),
        market: config.market
    });
    const data = await fetchJson(`https://api.spotify.com/v1/search?${params}`, {
        timeout: config.timeout,
        headers: { "Authorization": `Bearer ${token}` }
    });
    const result = {
        query,
        source: "spotify-api",
        tracks: [],
        albums: [],
        artists: [],
        playlists: []
    };

    if (types.includes("track")) {
        result.tracks = (data.tracks?.items || []).map((item) => mapSpotifyItem(item, "track"));
    }

    if (types.includes("album")) {
        result.albums = (data.albums?.items || []).map((item) => mapSpotifyItem(item, "album"));
    }

    if (types.includes("artist")) {
        result.artists = (data.artists?.items || []).map((item) => mapSpotifyItem(item, "artist"));
    }

    if (types.includes("playlist")) {
        result.playlists = (data.playlists?.items || []).filter(Boolean).map((item) => mapSpotifyItem(item, "playlist"));
    }

    return result;
}

async function searchItunes(query, type, config) {
    const entity = type === "track" ? "song" : type === "artist" ? "musicArtist" : type;
    const params = new URLSearchParams({
        term: query,
        media: "music",
        entity,
        limit: String(config.limit),
        country: config.market
    });
    const data = await fetchJson(`https://itunes.apple.com/search?${params}`, {
        timeout: config.timeout
    });

    return (data.results || []).map((item) => mapItunesItem(item, type));
}

async function search(query, options = {}) {
    try {
        if (typeof query !== "string" || !query.trim()) {
            throw new Error("Search query is required");
        }

        const config = validateOptions(options);
        const requestedType = String(options.type || "all").toLowerCase();
        const types = requestedType === "all" ? validTypes : [requestedType];

        if (types.some((type) => !validTypes.includes(type))) {
            throw new Error("Type must be all, track, album, artist, or playlist");
        }

        const spotifyResult = await searchSpotifyApi(query.trim(), types, config, options);

        if (spotifyResult) {
            return success(spotifyResult);
        }

        const result = {
            query: query.trim(),
            source: "itunes-search-api",
            spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(query.trim())}`,
            tracks: [],
            albums: [],
            artists: [],
            playlists: [],
            note: "Playlist search requires SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET for the official Spotify Web API"
        };

        if (types.includes("track")) {
            result.tracks = await searchItunes(query.trim(), "track", config);
        }

        if (types.includes("album")) {
            result.albums = await searchItunes(query.trim(), "album", config);
        }

        if (types.includes("artist")) {
            result.artists = await searchItunes(query.trim(), "artist", config);
        }

        return success(result);
    } catch (error) {
        return failure(error);
    }
}

function parseSpotifyInput(input, expectedType) {
    if (typeof input !== "string" || !input.trim()) {
        throw new Error("Spotify URL or ID is required");
    }

    const value = input.trim();
    const uriMatch = value.match(/^spotify:(track|album|artist|playlist):([A-Za-z0-9]+)$/);

    if (uriMatch) {
        if (expectedType && uriMatch[1] !== expectedType) {
            throw new Error(`Expected a Spotify ${expectedType} URL or ID`);
        }

        return { type: uriMatch[1], id: uriMatch[2] };
    }

    if (/^[A-Za-z0-9]{22}$/.test(value)) {
        if (!expectedType) {
            throw new Error("Type is required when using a Spotify ID");
        }

        return { type: expectedType, id: value };
    }

    const url = new URL(value);

    if (url.hostname.toLowerCase() !== "open.spotify.com") {
        throw new Error("URL must use the open.spotify.com domain");
    }

    const parts = url.pathname.split("/").filter(Boolean);
    const typeIndex = parts.findIndex((part) => validTypes.includes(part));

    if (typeIndex < 0 || !parts[typeIndex + 1]) {
        throw new Error("Spotify URL does not contain a track, album, artist, or playlist ID");
    }

    const type = parts[typeIndex];

    if (expectedType && type !== expectedType) {
        throw new Error(`Expected a Spotify ${expectedType} URL or ID`);
    }

    return { type, id: parts[typeIndex + 1] };
}

function findEntity(value, type, id, depth = 0) {
    if (!value || typeof value !== "object" || depth > 12) {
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

async function detailFromEmbed(type, id, config) {
    const spotifyUrl = `https://open.spotify.com/${type}/${id}`;
    const oembed = await fetchJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`, {
        timeout: config.timeout
    }).catch(() => null);
    const response = await fetch(`https://open.spotify.com/embed/${type}/${id}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(config.timeout)
    });
    const html = await response.text();
    const nextData = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    let entity = null;

    if (nextData) {
        try {
            entity = findEntity(JSON.parse(nextData[1]), type, id);
        } catch (error) {
            entity = null;
        }
    }

    const artists = Array.isArray(entity?.artists)
        ? entity.artists.map((artist) => ({
            id: artist.id || null,
            name: artist.name || null,
            url: artist.id ? `https://open.spotify.com/artist/${artist.id}` : null
        }))
        : [];

    return {
        type,
        id,
        name: entity?.name || entity?.title || oembed?.title || null,
        artists,
        album: entity?.album ? {
            id: entity.album.id || null,
            name: entity.album.name || null,
            releaseDate: entity.album.release_date || entity.album.releaseDate || null,
            totalTracks: entity.album.total_tracks ?? null,
            url: entity.album.id ? `https://open.spotify.com/album/${entity.album.id}` : null
        } : null,
        cover: entity?.images?.[0]?.url || entity?.coverArt?.sources?.[0]?.url || oembed?.thumbnail_url || null,
        durationMs: entity?.duration_ms ?? entity?.duration ?? null,
        explicit: entity?.explicit ?? entity?.isExplicit ?? null,
        previewUrl: entity?.preview_url || entity?.audioPreview?.url || null,
        url: spotifyUrl,
        uri: `spotify:${type}:${id}`,
        embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
        source: "spotify-oembed-embed"
    };
}

async function detail(input, options = {}) {
    try {
        const config = validateOptions(options);
        const expectedType = options.type ? String(options.type).toLowerCase() : null;

        if (expectedType && !validTypes.includes(expectedType)) {
            throw new Error("Type must be track, album, artist, or playlist");
        }

        const { type, id } = parseSpotifyInput(input, expectedType);
        const token = await getSpotifyToken({ ...options, timeout: config.timeout });

        if (token) {
            const params = new URLSearchParams({ market: config.market });
            const data = await fetchJson(`https://api.spotify.com/v1/${type}s/${id}?${params}`, {
                timeout: config.timeout,
                headers: { "Authorization": `Bearer ${token}` }
            });
            const result = mapSpotifyItem(data, type);
            result.source = "spotify-api";

            if (type === "album" && Array.isArray(data.tracks?.items)) {
                result.tracks = data.tracks.items.map((item) => mapSpotifyItem(item, "track"));
            }

            if (type === "playlist" && Array.isArray(data.tracks?.items)) {
                result.tracks = data.tracks.items.map((item) => mapSpotifyItem(item.track, "track")).filter(Boolean);
            }

            return success(result);
        }

        return success(await detailFromEmbed(type, id, config));
    } catch (error) {
        return failure(error);
    }
}

async function track(input, options = {}) {
    return detail(input, { ...options, type: "track" });
}

async function album(input, options = {}) {
    return detail(input, { ...options, type: "album" });
}

async function artist(input, options = {}) {
    return detail(input, { ...options, type: "artist" });
}

async function playlist(input, options = {}) {
    return detail(input, { ...options, type: "playlist" });
}

module.exports = {
    search,
    track,
    album,
    artist,
    playlist,
    detail
};

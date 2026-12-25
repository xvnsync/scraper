/*
 * Judul : YouTube Music Scraper
 * Base URL : https://music.youtube.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper YouTube Music untuk mencari lagu, video, album, artis, dan playlist. Mendukung pengambilan detail lagu, lirik, antrean pemutaran, informasi album dan artis, playlist, charts, explore feed, serta thumbnail dalam berbagai kualitas. Dilengkapi fitur download audio ke format MP3, M4A, atau OPUS dan download video dengan pilihan resolusi menggunakan yt-dlp.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const readline = require('readline');

const CREATOR = 'XvnSynC - t.me/luyatiem';
const SOURCE = 'https://music.youtube.com/';
const DOWNLOAD_DIR = '/storage/emulated/0/bot';

const ENDPOINTS = {
    origin: 'https://music.youtube.com',
    youtube: 'https://www.youtube.com'
};

const CONFIG_OPTS = {
    timeout: 45000,
    contextCache: 1800000
};

const SEARCH_FILTERS = {
    songs: 'EgWKAQIIAWoSEAUQAxAJEAoQERAQEAQQDhAV',
    videos: 'EgWKAQIQAWoSEAUQAxAJEAoQERAQEAQQDhAV',
    albums: 'EgWKAQIYAWoSEAUQAxAJEAoQERAQEAQQDhAV',
    artists: 'EgWKAQIgAWoSEAUQAxAJEAoQERAQEAQQDhAV',
    playlists: 'EgeKAQQoADgBahIQBRADEAkQChAREBAQBBAOEBU%3D',
    community_playlists: 'EgeKAQQoAEABahIQBRADEAkQChAREBAQBBAOEBU%3D'
};

const DEFAULT_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36',
    'Accept-Language': 'id,en-US;q=0.9,en;q=0.8'
};

const MENU = {
    '1': { name: 'Search Musik', mode: 'search' },
    '2': { name: 'Detail Lagu', mode: 'track' },
    '3': { name: 'Lirik Lagu', mode: 'lyrics' },
    '4': { name: 'Antrean Lagu', mode: 'queue' },
    '5': { name: 'Detail Album', mode: 'album' },
    '6': { name: 'Detail Artis', mode: 'artist' },
    '7': { name: 'Detail Playlist', mode: 'playlist' },
    '8': { name: 'Charts Feed', mode: 'charts' },
    '9': { name: 'Explore Feed', mode: 'explore' },
    '10': { name: 'Thumbnail', mode: 'thumbnail' },
    '11': { name: 'Download Audio', mode: 'ytdlp_audio' },
    '12': { name: 'Download Video', mode: 'ytdlp_video' }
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
    RESULT: UI.green,
    ERROR: UI.red
};

let sessionCache = null;
let sessionUpdatedAt = 0;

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

function loadCookieHeader(customCookie = null) {
    if (customCookie === false || customCookie === '') return '';

    if (typeof customCookie === 'string' && customCookie.includes('=')) {
        return customCookie.trim();
    }

    const files = [
        typeof customCookie === 'string' ? customCookie : null,
        path.join(__dirname, 'ytmusic.txt'),
        path.join(__dirname, 'ytcook.txt'),
        'ytmusic.txt',
        'ytcook.txt'
    ].filter(Boolean);

    const found = files.find(file => {
        try {
            return fs.existsSync(file);
        } catch {
            return false;
        }
    });

    if (!found) return '';

    try {
        return fs.readFileSync(found, 'utf8')
            .split('\n')
            .map(line => line.trim())
            .filter(line => line && (!line.startsWith('#') || line.startsWith('#HttpOnly_')))
            .map(line => {
                const clean = line.replace(/^#HttpOnly_/, '');
                const cols = clean.includes('\t')
                    ? clean.split('\t')
                    : clean.split(/\s+/);

                return cols.length >= 7
                    ? `${cols[5]}=${cols[6]}`
                    : line;
            })
            .join('; ');
    } catch {
        return '';
    }
}

async function resolveSessionConfig(customCookie = null) {
    const cookieHeader = loadCookieHeader(customCookie);
    const now = Date.now();

    if (
        sessionCache &&
        now - sessionUpdatedAt < CONFIG_OPTS.contextCache &&
        sessionCache.cookieHeader === cookieHeader
    ) {
        return sessionCache;
    }

    const [htmlBody, visitorToken] = await Promise.all([
        fetch(ENDPOINTS.origin, {
            headers: {
                ...DEFAULT_HEADERS,
                ...(cookieHeader ? { Cookie: cookieHeader } : {})
            },
            signal: AbortSignal.timeout(CONFIG_OPTS.timeout)
        }).then(res => {
            if (!res.ok) {
                const err = new Error(`Gagal mengambil halaman YouTube Music: HTTP ${res.status}`);
                err.statusCode = res.status;
                throw err;
            }
            return res.text();
        }),

        fetch(`${ENDPOINTS.youtube}/sw.js_data`, {
            headers: cookieHeader ? { Cookie: cookieHeader } : {},
            signal: AbortSignal.timeout(CONFIG_OPTS.timeout)
        })
            .then(res => res.text())
            .then(raw => JSON.parse(raw.slice(5))[0][2][0][0][13])
            .catch(() => undefined)
    ]);

    const apiKey = htmlBody.match(/"INNERTUBE_API_KEY":\s*"([^"]+)"/)?.[1];
    const clientVersion =
        htmlBody.match(/"INNERTUBE_CLIENT_VERSION":\s*"([^"]+)"/)?.[1] ||
        '1.20261011.16.00';

    if (!apiKey) {
        throw new Error('YouTube Music API key tidak ditemukan');
    }

    sessionCache = {
        apiKey,
        clientVersion,
        visitorData: visitorToken,
        cookieHeader,
        context: {
            client: {
                clientName: 'WEB_REMIX',
                clientVersion,
                hl: 'id',
                gl: 'ID',
                ...(visitorToken ? { visitorData: visitorToken } : {})
            }
        }
    };

    sessionUpdatedAt = now;
    return sessionCache;
}

function parseMediaId(input) {
    if (!input) return null;

    const val = String(input).trim();

    if (
        val.startsWith('MPREb_') ||
        val.startsWith('UC') ||
        val.startsWith('VL') ||
        val.startsWith('PL') ||
        val.startsWith('OLAK5uy_')
    ) {
        return null;
    }

    const match = val.match(
        /(?:youtu\.be\/|music\.youtube\.com\/(?:watch\?v=|watch\?.+&v=)|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/
    );

    if (match) return match[1];

    return /^[a-zA-Z0-9_-]{11}$/.test(val) ? val : null;
}

function parseCollectionId(input) {
    if (!input) return null;

    const val = String(input).trim();
    if (!val) return null;

    if (/^[a-zA-Z0-9_-]{11}$/.test(val)) {
        return null;
    }

    const entityMatch = val.match(
        /(?:channel\/|browse\/|artist\/)(UC[a-zA-Z0-9_-]+|MPREb_[a-zA-Z0-9_-]+|FEmusic_[a-zA-Z0-9_-]+)/
    );

    if (entityMatch) return entityMatch[1];

    const listMatch = val.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    if (listMatch) {
        const id = listMatch[1];
        return id.startsWith('VL') ? id : `VL${id}`;
    }

    if (val.startsWith('PL') || val.startsWith('OLAK5uy_') || val.startsWith('RDCLAK5uy_')) {
        return `VL${val}`;
    }

    return val;
}

async function callMusicApi(endpoint, payload, options = {}) {
    const cookieOpt = options.cookie !== undefined
        ? options.cookie
        : options.cookies;

    const cfg = await resolveSessionConfig(cookieOpt);
    const url = `${ENDPOINTS.origin}/youtubei/v1/${endpoint}?key=${cfg.apiKey}`;

    const context = {
        ...cfg.context,
        client: {
            ...cfg.context.client,
            ...(options.gl ? { gl: options.gl.toUpperCase() } : {})
        }
    };

    const res = await fetch(url, {
        method: 'POST',
        headers: {
            ...DEFAULT_HEADERS,
            'Content-Type': 'application/json',
            Origin: ENDPOINTS.origin,
            Referer: `${ENDPOINTS.origin}/`,
            ...(cfg.cookieHeader ? { Cookie: cfg.cookieHeader } : {})
        },
        body: JSON.stringify({
            context,
            ...payload
        }),
        signal: AbortSignal.timeout(CONFIG_OPTS.timeout)
    });

    if (!res.ok) {
        const err = new Error(`YouTube Music API error: HTTP ${res.status}`);
        err.statusCode = res.status;
        throw err;
    }

    return res.json();
}

function readRowRuns(item, colIdx) {
    return item?.flexColumns?.[colIdx]
        ?.musicResponsiveListItemFlexColumnRenderer
        ?.text?.runs || [];
}

function mapListEntry(item) {
    const renderer = item?.musicResponsiveListItemRenderer;
    if (!renderer) return null;

    const r0 = readRowRuns(renderer, 0);
    const r1 = readRowRuns(renderer, 1);
    const r2 = readRowRuns(renderer, 2);

    const title = r0[0]?.text || '';
    const subtitle = r1[0]?.text || '';

    const artists = r1
        .filter(run => run.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('UC'))
        .map(run => ({
            name: run.text,
            id: run.navigationEndpoint.browseEndpoint.browseId
        }));

    const albumRun =
        r1.find(run => run.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('MPREb_')) ||
        r2.find(run => run.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('MPREb_'));

    const album = albumRun
        ? {
            name: albumRun.text,
            id: albumRun.navigationEndpoint.browseEndpoint.browseId
        }
        : null;

    const durationRun =
        r1.find(run => /^\d+:\d+$/.test(run.text)) ||
        r2.find(run => /^\d+:\d+$/.test(run.text)) ||
        renderer.fixedColumns?.[0]
            ?.musicResponsiveListItemFixedColumnRenderer
            ?.text?.runs?.[0];

    const playsRun =
        r1.find(run => /plays|views/i.test(run.text)) ||
        r2.find(run => /plays|views/i.test(run.text));

    const videoId =
        renderer.playlistItemData?.videoId ||
        renderer.overlay?.musicItemThumbnailOverlayRenderer
            ?.content?.musicPlayButtonRenderer
            ?.playNavigationEndpoint?.watchEndpoint?.videoId ||
        r0[0]?.navigationEndpoint?.watchEndpoint?.videoId;

    const browseId =
        r0[0]?.navigationEndpoint?.browseEndpoint?.browseId ||
        renderer.navigationEndpoint?.browseEndpoint?.browseId;

    const thumbnails =
        renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];

    let type = 'unknown';
    const label = subtitle.toLowerCase();

    if (label.includes('song')) type = 'song';
    else if (label.includes('video')) type = 'video';
    else if (label.includes('artist')) type = 'artist';
    else if (label.includes('album') || label.includes('ep')) type = 'album';
    else if (label.includes('playlist')) type = 'playlist';
    else if (videoId) type = 'song';
    else if (browseId?.startsWith('UC')) type = 'artist';
    else if (browseId?.startsWith('MPREb_')) type = 'album';
    else if (browseId?.startsWith('VL')) type = 'playlist';

    return {
        type,
        title,
        videoId: videoId || null,
        browseId: browseId || null,
        artists,
        album,
        duration: durationRun?.text || null,
        plays: playsRun?.text || null,
        thumbnail: thumbnails.at(-1)?.url || null,
        thumbnails
    };
}

async function runSearch(query, options = {}) {
    if (!query || !query.trim()) {
        throw new Error('Search query tidak boleh kosong');
    }

    const filter = (options.filter || 'all').toLowerCase();
    const payload = { query: query.trim() };

    if (SEARCH_FILTERS[filter]) {
        payload.params = SEARCH_FILTERS[filter];
    }

    const data = await callMusicApi('search', payload, options);

    const sections =
        data.contents?.tabbedSearchResultsRenderer?.tabs?.[0]
            ?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    if (filter !== 'all') {
        const contents = sections[0]?.musicShelfRenderer?.contents || [];
        return contents.map(mapListEntry).filter(Boolean);
    }

    let topResult = null;

    const topCard = sections.find(item => item.musicCardShelfRenderer)
        ?.musicCardShelfRenderer;

    if (topCard) {
        const subtitleRuns = topCard.subtitle?.runs || [];
        const thumbnails =
            topCard.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];

        topResult = {
            title: topCard.title?.runs?.[0]?.text,
            type: subtitleRuns[0]?.text || 'top',
            subtitle: subtitleRuns.map(item => item.text).join(''),
            videoId:
                topCard.onTap?.watchEndpoint?.videoId ||
                topCard.buttons?.[0]?.buttonRenderer?.command?.watchEndpoint?.videoId ||
                null,
            browseId: topCard.onTap?.browseEndpoint?.browseId || null,
            thumbnail: thumbnails.at(-1)?.url || null,
            thumbnails
        };
    }

    const result = {
        query: query.trim(),
        topResult,
        songs: [],
        videos: [],
        albums: [],
        artists: [],
        playlists: []
    };

    for (const section of sections) {
        const shelf = section.musicShelfRenderer;
        const items = section.itemSectionRenderer?.contents || shelf?.contents || [];
        const shelfTitle = (shelf?.title?.runs?.[0]?.text || '').toLowerCase();

        for (const item of items) {
            const parsed = mapListEntry(item);
            if (!parsed) continue;

            let type = parsed.type;

            if (shelf) {
                if (shelfTitle.includes('song')) type = 'song';
                else if (shelfTitle.includes('video')) type = 'video';
                else if (shelfTitle.includes('album')) type = 'album';
                else if (shelfTitle.includes('artist')) type = 'artist';
                else if (shelfTitle.includes('playlist')) type = 'playlist';
            }

            if (result[`${type}s`]) {
                result[`${type}s`].push(parsed);
            } else if (type === 'song') {
                result.songs.push(parsed);
            }
        }
    }

    return result;
}

async function runLyrics(input, options = {}) {
    let videoId = parseMediaId(input);

    if (!videoId) {
        const list = await runSearch(input, {
            ...options,
            filter: 'songs'
        });

        if (list[0]?.videoId) {
            videoId = list[0].videoId;
        }
    }

    if (!videoId) {
        throw new Error('Video ID tidak valid');
    }

    const data = await callMusicApi('next', { videoId }, options);

    const tabs =
        data.contents?.singleColumnMusicWatchNextResultsRenderer
            ?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs || [];

    const lyricsTab = tabs.find(tab =>
        tab.tabRenderer?.endpoint?.browseEndpoint
            ?.browseEndpointContextSupportedConfigs
            ?.browseEndpointContextMusicConfig?.pageType === 'MUSIC_PAGE_TYPE_TRACK_LYRICS'
    );

    const browseId = lyricsTab?.tabRenderer?.endpoint?.browseEndpoint?.browseId;

    if (!browseId) {
        return {
            videoId,
            lyrics: null,
            source: null
        };
    }

    const browseData = await callMusicApi('browse', { browseId }, options);

    const shelf = browseData.contents?.sectionListRenderer
        ?.contents?.[0]?.musicDescriptionShelfRenderer;

    return {
        videoId,
        lyrics: shelf?.description?.runs?.map(item => item.text).join('') || null,
        source: shelf?.footer?.runs?.map(item => item.text).join('') || null
    };
}

async function runQueue(input, options = {}) {
    const videoId = parseMediaId(input);

    if (!videoId) {
        throw new Error('Video ID tidak valid');
    }

    const data = await callMusicApi('next', {
        videoId,
        playlistId: `RDAMVM${videoId}`
    }, options);

    const items =
        data.contents?.singleColumnMusicWatchNextResultsRenderer
            ?.tabbedRenderer?.watchNextTabbedResultsRenderer
            ?.tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer
            ?.content?.playlistPanelRenderer?.contents || [];

    const queue = [];

    for (const item of items) {
        const renderer = item.playlistPanelVideoRenderer;
        if (!renderer) continue;

        const thumbnails = renderer.thumbnail?.thumbnails || [];

        queue.push({
            title: renderer.title?.runs?.[0]?.text || null,
            videoId: renderer.videoId || null,
            subtitle: renderer.longBylineText?.runs?.map(item => item.text).join('') || '',
            duration: renderer.lengthText?.runs?.[0]?.text || null,
            thumbnail: thumbnails.at(-1)?.url || null
        });
    }

    return {
        videoId,
        total: queue.length,
        queue
    };
}

async function runTrack(input, options = {}) {
    let videoId = parseMediaId(input);

    if (!videoId) {
        const list = await runSearch(input, {
            ...options,
            filter: 'songs'
        });

        if (list[0]?.videoId) {
            videoId = list[0].videoId;
        }
    }

    if (!videoId) {
        throw new Error('Video ID tidak valid');
    }

    const [playerData, nextData] = await Promise.all([
        callMusicApi('player', { videoId }, options).catch(() => ({})),
        callMusicApi('next', { videoId }, options).catch(() => ({}))
    ]);

    const details = playerData.videoDetails || {};
    const durationSeconds = Number.parseInt(details.lengthSeconds, 10) || 0;
    const duration = `${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, '0')}`;

    const thumbnails = details.thumbnail?.thumbnails || [];
    const thumbnail = thumbnails.at(-1)?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    const queueItem = nextData.contents
        ?.singleColumnMusicWatchNextResultsRenderer
        ?.tabbedRenderer?.watchNextTabbedResultsRenderer
        ?.tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer
        ?.content?.playlistPanelRenderer?.contents?.[0]?.playlistPanelVideoRenderer;

    let lyrics = null;
    let queue = null;

    if (options.lyrics) {
        lyrics = await runLyrics(videoId, options);
    }

    if (options.queue || options.related) {
        queue = await runQueue(videoId, options);
    }

    return {
        videoId,
        title: details.title || queueItem?.title?.runs?.[0]?.text || null,
        author: details.author || queueItem?.longBylineText?.runs?.map(item => item.text).join('') || null,
        channelId: details.channelId || null,
        durationSeconds,
        duration: durationSeconds ? duration : (queueItem?.lengthText?.runs?.[0]?.text || null),
        thumbnail,
        thumbnails,
        ...(lyrics ? {
            lyrics: lyrics.lyrics,
            lyricsSource: lyrics.source
        } : {}),
        ...(queue ? { queue: queue.queue } : {})
    };
}

async function runAlbum(input, options = {}) {
    const raw = String(input || '').trim();
    let browseId = parseCollectionId(raw);

    if (!browseId) {
        throw new Error('Album ID tidak valid');
    }

    let data = null;
    try {
        data = await callMusicApi('browse', { browseId }, options);
    } catch (err) {
        if (err.statusCode === 400 && !browseId.startsWith('MPREb_')) {
            const alt = await runSearch(raw, { ...options, filter: 'albums' });
            const matchItem = alt.find(entry => entry.browseId);
            if (matchItem?.browseId) {
                browseId = matchItem.browseId;
                data = await callMusicApi('browse', { browseId }, options);
            } else {
                return {
                    browseId: raw,
                    title: null,
                    subtitle: '',
                    secondSubtitle: '',
                    thumbnail: null,
                    thumbnails: [],
                    description: null,
                    totalTracks: 0,
                    tracks: [],
                    fallbackSearch: alt
                };
            }
        } else {
            throw err;
        }
    }

    const renderer = data.contents?.twoColumnBrowseResultsRenderer;
    const header =
        renderer?.tabs?.[0]?.tabRenderer?.content
            ?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer ||
        data.header?.musicDetailHeaderRenderer ||
        data.header?.musicImmersiveHeaderRenderer;

    const thumbnails =
        header?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
        header?.thumbnail?.thumbnails ||
        [];

    const sections =
        renderer?.secondaryContents?.sectionListRenderer?.contents ||
        data.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents ||
        [];

    const shelf =
        sections.find(item => item.musicShelfRenderer)?.musicShelfRenderer ||
        sections.find(item => item.musicPlaylistShelfRenderer)?.musicPlaylistShelfRenderer;

    const tracks = [];

    for (const [index, item] of (shelf?.contents || []).entries()) {
        const row = item.musicResponsiveListItemRenderer;
        if (!row) continue;

        const columns = row.flexColumns || [];
        const title = columns[0]?.musicResponsiveListItemFlexColumnRenderer
            ?.text?.runs?.[0]?.text;

        const videoId =
            row.playlistItemData?.videoId ||
            row.overlay?.musicItemThumbnailOverlayRenderer?.content
                ?.musicPlayButtonRenderer?.playNavigationEndpoint
                ?.watchEndpoint?.videoId;

        const artists = columns[1]?.musicResponsiveListItemFlexColumnRenderer
            ?.text?.runs
            ?.filter(run => run.navigationEndpoint?.browseEndpoint?.browseId)
            ?.map(run => ({
                name: run.text,
                id: run.navigationEndpoint.browseEndpoint.browseId
            })) || [];

        tracks.push({
            trackNumber: index + 1,
            title,
            videoId: videoId || null,
            duration: row.fixedColumns?.[0]
                ?.musicResponsiveListItemFixedColumnRenderer
                ?.text?.runs?.[0]?.text || null,
            artists
        });
    }

    return {
        browseId,
        title: header?.title?.runs?.[0]?.text || null,
        subtitle: header?.subtitle?.runs?.map(item => item.text).join('') || '',
        secondSubtitle: header?.secondSubtitle?.runs?.map(item => item.text).join('') || '',
        thumbnail: thumbnails.at(-1)?.url || null,
        thumbnails,
        description: header?.description?.musicDescriptionShelfRenderer
            ?.description?.runs?.map(item => item.text).join('') ||
            header?.description?.runs?.map(item => item.text).join('') ||
            null,
        totalTracks: tracks.length,
        tracks
    };
}

async function runArtist(input, options = {}) {
    const browseId = parseCollectionId(input);
    if (!browseId) throw new Error('Artist ID tidak valid');

    const data = await callMusicApi('browse', { browseId }, options);

    const header = data.header?.musicImmersiveHeaderRenderer;
    const thumbnails = header?.thumbnail?.musicThumbnailRenderer
        ?.thumbnail?.thumbnails || [];

    const sections = data.contents?.singleColumnBrowseResultsRenderer
        ?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const result = {
        browseId,
        name: header?.title?.runs?.[0]?.text || null,
        description: header?.description?.runs?.map(item => item.text).join('') || null,
        thumbnail: thumbnails.at(-1)?.url || null,
        thumbnails,
        topSongs: [],
        albums: [],
        singles: [],
        videos: [],
        similarArtists: []
    };

    for (const section of sections) {
        if (section.musicShelfRenderer) {
            for (const item of section.musicShelfRenderer.contents || []) {
                const parsed = mapListEntry(item);
                if (parsed) result.topSongs.push(parsed);
            }
        }

        const carousel = section.musicCarouselShelfRenderer;
        if (!carousel) continue;

        const title = (
            carousel.header?.musicCarouselShelfBasicHeaderRenderer
                ?.title?.runs?.map(item => item.text).join('') || ''
        ).toLowerCase();

        for (const item of carousel.contents || []) {
            const row = item.musicTwoRowItemRenderer;
            if (!row) continue;

            const rowThumbs = row.thumbnailRenderer?.musicThumbnailRenderer
                ?.thumbnail?.thumbnails || [];

            const entry = {
                title: row.title?.runs?.[0]?.text || null,
                subtitle: row.subtitle?.runs?.map(item => item.text).join('') || '',
                browseId: row.navigationEndpoint?.browseEndpoint?.browseId || null,
                videoId: row.navigationEndpoint?.watchEndpoint?.videoId || null,
                thumbnail: rowThumbs.at(-1)?.url || null
            };

            if (title.includes('album')) result.albums.push(entry);
            else if (title.includes('single') || title.includes('ep')) result.singles.push(entry);
            else if (title.includes('video')) result.videos.push(entry);
            else if (title.includes('fans might') || title.includes('similar')) {
                result.similarArtists.push(entry);
            }
        }
    }

    return result;
}

async function runPlaylist(input, options = {}) {
    const browseId = parseCollectionId(input);
    if (!browseId) throw new Error('Playlist ID tidak valid');

    const data = await callMusicApi('browse', { browseId }, options);
    const renderer = data.contents?.twoColumnBrowseResultsRenderer;

    const header = renderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer;

    const thumbnails = header?.thumbnail?.musicThumbnailRenderer
        ?.thumbnail?.thumbnails || [];

    const rawTracks = renderer?.secondaryContents?.sectionListRenderer
        ?.contents?.[0]?.musicPlaylistShelfRenderer?.contents || [];

    const tracks = [];

    for (const [index, item] of rawTracks.entries()) {
        const row = item.musicResponsiveListItemRenderer;
        if (!row) continue;

        const columns = row.flexColumns || [];
        const rowThumbs = row.thumbnail?.musicThumbnailRenderer
            ?.thumbnail?.thumbnails || [];

        const artists = columns[1]?.musicResponsiveListItemFlexColumnRenderer
            ?.text?.runs
            ?.filter(run => run.navigationEndpoint?.browseEndpoint?.browseId)
            ?.map(run => ({
                name: run.text,
                id: run.navigationEndpoint.browseEndpoint.browseId
            })) || [];

        tracks.push({
            position: index + 1,
            title: columns[0]?.musicResponsiveListItemFlexColumnRenderer
                ?.text?.runs?.[0]?.text || null,
            videoId: row.playlistItemData?.videoId || null,
            artists,
            duration: row.fixedColumns?.[0]
                ?.musicResponsiveListItemFixedColumnRenderer
                ?.text?.runs?.[0]?.text || null,
            thumbnail: rowThumbs.at(-1)?.url || null
        });
    }

    return {
        browseId,
        title: header?.title?.runs?.[0]?.text || null,
        subtitle: header?.subtitle?.runs?.map(item => item.text).join('') || '',
        secondSubtitle: header?.secondSubtitle?.runs?.map(item => item.text).join('') || '',
        description: header?.description?.musicDescriptionShelfRenderer
            ?.description?.runs?.map(item => item.text).join('') || null,
        thumbnail: thumbnails.at(-1)?.url || null,
        thumbnails,
        totalTracks: tracks.length,
        tracks
    };
}

async function runCharts(country = 'ID', options = {}) {
    const region = country.trim().toUpperCase() || 'ID';
    const data = await callMusicApi('browse', {
        browseId: 'FEmusic_charts',
        formData: {
            selectedValues: [region]
        }
    }, { ...options, gl: region });

    const sections = data.contents?.singleColumnBrowseResultsRenderer
        ?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const topArtists = [];

    for (const section of sections) {
        const carousel = section.musicCarouselShelfRenderer;
        if (!carousel) continue;

        const title = (
            carousel.header?.musicCarouselShelfBasicHeaderRenderer
                ?.title?.runs?.map(item => item.text).join('') || ''
        ).toLowerCase();

        if (!title.includes('artist')) continue;

        for (const [index, item] of (carousel.contents || []).entries()) {
            const row = item.musicTwoRowItemRenderer;
            const renderer = item.musicResponsiveListItemRenderer;

            if (row) {
                const thumbs = row.thumbnailRenderer?.musicThumbnailRenderer
                    ?.thumbnail?.thumbnails || [];

                topArtists.push({
                    rank: index + 1,
                    name: row.title?.runs?.[0]?.text || null,
                    subscribers: row.subtitle?.runs?.map(item => item.text).join('') || '',
                    browseId: row.navigationEndpoint?.browseEndpoint?.browseId || null,
                    thumbnail: thumbs.at(-1)?.url || null
                });
            } else if (renderer) {
                const columns = renderer.flexColumns || [];
                const thumbs = renderer.thumbnail?.musicThumbnailRenderer
                    ?.thumbnail?.thumbnails || [];

                topArtists.push({
                    rank: index + 1,
                    name: columns[0]?.musicResponsiveListItemFlexColumnRenderer
                        ?.text?.runs?.[0]?.text || null,
                    subscribers: columns[1]?.musicResponsiveListItemFlexColumnRenderer
                        ?.text?.runs?.map(item => item.text).join('') || '',
                    browseId: renderer.navigationEndpoint?.browseEndpoint?.browseId || null,
                    thumbnail: thumbs.at(-1)?.url || null
                });
            }
        }
    }

    return {
        country: region,
        topArtists
    };
}

async function runExplore(options = {}) {
    const data = await callMusicApi('browse', {
        browseId: 'FEmusic_explore'
    }, options);

    const sections = data.contents?.singleColumnBrowseResultsRenderer
        ?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const categories = [];

    for (const section of sections) {
        const carousel = section.musicCarouselShelfRenderer;
        if (!carousel) continue;

        const title = carousel.header?.musicCarouselShelfBasicHeaderRenderer
            ?.title?.runs?.map(item => item.text).join('');

        const items = [];

        for (const item of carousel.contents || []) {
            const row = item.musicTwoRowItemRenderer;
            if (!row) continue;

            const thumbs = row.thumbnailRenderer?.musicThumbnailRenderer
                ?.thumbnail?.thumbnails || [];

            items.push({
                title: row.title?.runs?.[0]?.text || null,
                subtitle: row.subtitle?.runs?.map(item => item.text).join('') || '',
                browseId: row.navigationEndpoint?.browseEndpoint?.browseId || null,
                videoId: row.navigationEndpoint?.watchEndpoint?.videoId || null,
                thumbnail: thumbs.at(-1)?.url || null
            });
        }

        if (title && items.length) {
            categories.push({
                title,
                items
            });
        }
    }

    return {
        totalCategories: categories.length,
        categories
    };
}

async function runThumbnail(input, options = {}) {
    const videoId = parseMediaId(input);
    const browseId = videoId ? null : parseCollectionId(input);

    if (!videoId && !browseId) {
        throw new Error('Video ID atau Browse ID tidak valid');
    }

    let title = '';
    let thumbnail = null;
    let thumbnails = [];

    if (videoId) {
        const track = await runTrack(videoId, options);
        title = track.title || videoId;
        thumbnail = track.thumbnail;
        thumbnails = track.thumbnails || [];
    } else if (browseId.startsWith('MPREb_')) {
        const album = await runAlbum(browseId, options);
        title = album.title || browseId;
        thumbnail = album.thumbnail;
        thumbnails = album.thumbnails || [];
    } else if (browseId.startsWith('UC')) {
        const artist = await runArtist(browseId, options);
        title = artist.name || browseId;
        thumbnail = artist.thumbnail;
        thumbnails = artist.thumbnails || [];
    } else if (browseId.startsWith('VL')) {
        const playlist = await runPlaylist(browseId, options);
        title = playlist.title || browseId;
        thumbnail = playlist.thumbnail;
        thumbnails = playlist.thumbnails || [];
    } else {
        throw new Error('Jenis thumbnail tidak dikenali');
    }

    let ultraHd = thumbnail;
    let hd = thumbnail;
    let medium = thumbnail;
    let small = thumbnail;

    if (thumbnail?.includes('googleusercontent.com')) {
        ultraHd = thumbnail.replace(/=w\d+-h\d+.*$/, '=w1200-h1200-l90-rj');
        hd = thumbnail.replace(/=w\d+-h\d+.*$/, '=w544-h544-l90-rj');
        medium = thumbnail.replace(/=w\d+-h\d+.*$/, '=w226-h226-l90-rj');
        small = thumbnail.replace(/=w\d+-h\d+.*$/, '=w120-h120-l90-rj');
    } else if (videoId) {
        ultraHd = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
        hd = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        medium = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
        small = `https://i.ytimg.com/vi/${videoId}/default.jpg`;
    }

    const quality = (options.quality || 'ultra_hd').toLowerCase();

    const selectedUrl = quality === 'small'
        ? small
        : quality === 'medium'
            ? medium
            : quality === 'hd'
                ? hd
                : ultraHd;

    return {
        id: videoId || browseId,
        title,
        quality,
        url: selectedUrl,
        sizes: {
            ultraHd,
            hd,
            medium,
            small
        },
        allThumbnails: thumbnails
    };
}

function buildDownloadTarget(input) {
    const raw = String(input || '').trim();
    if (!raw) {
        throw new Error('Judul, Video ID, atau URL wajib diisi');
    }

    const vid = parseMediaId(raw);
    if (vid) {
        return {
            id: vid,
            url: `https://music.youtube.com/watch?v=${vid}`
        };
    }

    if (/^https?:\/\//i.test(raw)) {
        return {
            id: raw,
            url: raw
        };
    }

    return {
        id: raw,
        url: `ytsearch1:${raw}`
    };
}

function execYtDlpProcess(args, timeoutMs = 240000) {
    return new Promise((resolve, reject) => {
        execFile('yt-dlp', args, { timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) {
                return reject(new Error((stderr || err.message || 'Gagal menjalankan yt-dlp').trim()));
            }
            resolve(String(stdout || '').trim());
        });
    });
}

async function runYtDlpDownload(input, kind = 'audio', quality = '') {
    const target = buildDownloadTarget(input);
    fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

    const beforeFiles = new Set(fs.readdirSync(DOWNLOAD_DIR));
    const outTemplate = path.join(DOWNLOAD_DIR, '%(title)s [%(id)s].%(ext)s');
    const args = [
        '--no-warnings',
        '--no-playlist',
        '-o', outTemplate
    ];

    if (kind === 'audio') {
        const audioFmt = (quality || 'mp3').trim().toLowerCase();
        writeLog('SCRAPE', `Mengunduh audio (${audioFmt}): ${target.url}...`, '◎');
        args.push('-x', '--audio-format', audioFmt, '--audio-quality', '0');
    } else {
        const maxHeight = String(quality || '').trim().replace(/p$/i, '');
        writeLog('SCRAPE', `Mengunduh video${maxHeight ? ` (${maxHeight}p)` : ''}: ${target.url}...`, '◎');
        if (/^\d+$/.test(maxHeight)) {
            args.push('-f', `bv*[height<=${maxHeight}]+ba/b[height<=${maxHeight}]/b`, '--merge-output-format', 'mp4');
        } else {
            args.push('-f', 'bv*+ba/b', '--merge-output-format', 'mp4');
        }
    }

    args.push(target.url);
    const log = await execYtDlpProcess(args, 240000);

    const files = fs.readdirSync(DOWNLOAD_DIR)
        .filter(name => !beforeFiles.has(name))
        .map(name => path.join(DOWNLOAD_DIR, name));

    const savedPath = files[0] || null;
    const stat = savedPath && fs.existsSync(savedPath) ? fs.statSync(savedPath) : null;

    writeLog('PARSE', `Selesai diunduh (${files.length || 1} file)`, '✓');

    return {
        id: target.id,
        sourceUrl: target.url,
        kind,
        format: kind === 'audio' ? (quality || 'mp3').trim().toLowerCase() : 'mp4',
        outputDir: DOWNLOAD_DIR,
        files,
        savedPath,
        size: stat ? stat.size : null,
        formattedSize: stat ? `${(stat.size / (1024 * 1024)).toFixed(2)} MB` : null,
        log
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
        showHeader('YOUTUBE MUSIC SCRAPER');
        console.log('');
        writeLog('INIT', 'YouTube Music scraper initialized', '✓');
        console.log('');

        showDivider('MENU FITUR');
        console.log('');

        const keys = Object.keys(MENU);
        const half = Math.ceil(keys.length / 2);

        for (let i = 0; i < half; i++) {
            const leftKey = keys[i];
            const rightKey = keys[i + half];

            const leftCol = ` ${UI.dim('[')}${UI.cyan(leftKey.padStart(2, '0'))}${UI.dim(']')} ${UI.white(MENU[leftKey].name.padEnd(18, ' '))}`;
            const rightCol = rightKey
                ? ` ${UI.dim('[')}${UI.cyan(rightKey.padStart(2, '0'))}${UI.dim(']')} ${UI.white(MENU[rightKey].name)}`
                : '';

            console.log(`${leftCol}${rightCol}`);
        }

        console.log('');

        const selected = await askInput('Select Menu');
        const chosen = MENU[selected];

        if (!chosen) {
            const err = new Error('Pilihan fitur tidak tersedia.');
            err.statusCode = 400;
            throw err;
        }

        let inputOne = '';
        let inputTwo = '';
        let inputThree = '';

        if (chosen.mode === 'search') {
            inputOne = await askInput('Kata kunci pencarian');
            inputTwo = await askInput('Filter (all/songs/videos/albums/artists/playlists, Enter: all)');
        } else if (chosen.mode === 'track') {
            inputOne = await askInput('Judul, Video ID, atau URL lagu');
            inputTwo = await askInput('Ambil lirik? (y/N)');
            inputThree = await askInput('Ambil antrean? (y/N)');
        } else if (chosen.mode === 'lyrics') {
            inputOne = await askInput('Judul, Video ID, atau URL lagu');
        } else if (chosen.mode === 'queue') {
            inputOne = await askInput('URL atau Video ID');
        } else if (chosen.mode === 'album') {
            inputOne = await askInput('Album URL atau Browse ID');
        } else if (chosen.mode === 'artist') {
            inputOne = await askInput('Artist URL atau Browse ID');
        } else if (chosen.mode === 'playlist') {
            inputOne = await askInput('Playlist URL atau Browse ID');
        } else if (chosen.mode === 'charts') {
            inputOne = await askInput('Kode negara (ID/US/JP, Enter: ID)');
        } else if (chosen.mode === 'thumbnail') {
            inputOne = await askInput('URL, Video ID, atau Browse ID');
            inputTwo = await askInput('Kualitas (ultra_hd/hd/medium/small, Enter: ultra_hd)');
        } else if (chosen.mode === 'ytdlp_audio') {
            inputOne = await askInput('Judul, Video ID, atau URL');
            inputTwo = await askInput('Format audio (mp3/m4a/opus, Enter: mp3)');
        } else if (chosen.mode === 'ytdlp_video') {
            inputOne = await askInput('Judul, Video ID, atau URL');
            inputTwo = await askInput('Resolusi max (720/1080, Enter: best)');
        }

        console.log('');
        writeLog('INPUT', `Menu: ${chosen.name}`, '◎');
        if (inputOne) writeLog('INPUT', `Input: ${inputOne}`, '◎');
        if (inputTwo) writeLog('INPUT', `Option: ${inputTwo}`, '◎');
        if (inputThree) writeLog('INPUT', `Extra: ${inputThree}`, '◎');
        console.log('');

        let dataResult;

        if (chosen.mode === 'search') {
            writeLog('SCRAPE', `Mencari "${inputOne}"...`, '◎');
            dataResult = await runSearch(inputOne, { filter: inputTwo || 'all' });
            const count = Array.isArray(dataResult)
                ? dataResult.length
                : (dataResult.songs?.length || 0) + (dataResult.videos?.length || 0);
            writeLog('PARSE', `Ditemukan ${count} item`, '✓');
        } else if (chosen.mode === 'track') {
            writeLog('SCRAPE', `Mengambil detail lagu "${inputOne}"...`, '◎');
            dataResult = await runTrack(inputOne, {
                lyrics: /^y$/i.test(inputTwo),
                queue: /^y$/i.test(inputThree)
            });
            writeLog('PARSE', `Judul: ${dataResult.title || '-'}`, '✓');
        } else if (chosen.mode === 'lyrics') {
            writeLog('SCRAPE', `Mengambil lirik "${inputOne}"...`, '◎');
            dataResult = await runLyrics(inputOne);
            writeLog('PARSE', dataResult?.lyrics ? 'Lirik berhasil dimuat' : 'Lirik tidak tersedia', '✓');
        } else if (chosen.mode === 'queue') {
            writeLog('SCRAPE', `Mengambil antrean "${inputOne}"...`, '◎');
            dataResult = await runQueue(inputOne);
            writeLog('PARSE', `Ditemukan ${dataResult.total} lagu di antrean`, '✓');
        } else if (chosen.mode === 'album') {
            writeLog('SCRAPE', `Mengambil album "${inputOne}"...`, '◎');
            dataResult = await runAlbum(inputOne);
            writeLog('PARSE', `Album: ${dataResult.title || dataResult.browseId} (${dataResult.totalTracks} track)`, '✓');
        } else if (chosen.mode === 'artist') {
            writeLog('SCRAPE', `Mengambil artis "${inputOne}"...`, '◎');
            dataResult = await runArtist(inputOne);
            writeLog('PARSE', `Artis: ${dataResult.name || dataResult.browseId}`, '✓');
        } else if (chosen.mode === 'playlist') {
            writeLog('SCRAPE', `Mengambil playlist "${inputOne}"...`, '◎');
            dataResult = await runPlaylist(inputOne);
            writeLog('PARSE', `Playlist: ${dataResult.title || dataResult.browseId} (${dataResult.totalTracks} track)`, '✓');
        } else if (chosen.mode === 'charts') {
            writeLog('SCRAPE', `Mengambil charts (${(inputOne || 'ID').toUpperCase()})...`, '◎');
            dataResult = await runCharts(inputOne || 'ID');
            writeLog('PARSE', `Ditemukan ${dataResult.topArtists.length} artis teratas`, '✓');
        } else if (chosen.mode === 'explore') {
            writeLog('SCRAPE', 'Mengambil explore feed...', '◎');
            dataResult = await runExplore();
            writeLog('PARSE', `Ditemukan ${dataResult.totalCategories} kategori`, '✓');
        } else if (chosen.mode === 'thumbnail') {
            writeLog('SCRAPE', `Mengambil thumbnail "${inputOne}"...`, '◎');
            dataResult = await runThumbnail(inputOne, { quality: inputTwo || 'ultra_hd' });
            writeLog('PARSE', `Thumbnail (${dataResult.quality}) siap`, '✓');
        } else if (chosen.mode === 'ytdlp_audio') {
            dataResult = await runYtDlpDownload(inputOne, 'audio', inputTwo);
        } else if (chosen.mode === 'ytdlp_video') {
            dataResult = await runYtDlpDownload(inputOne, 'video', inputTwo);
        }

        const elapsed = Date.now() - startedAt;

        console.log('');
        writeLog('RESULT', `Selesai dalam ${elapsed} ms`, '✓');
        console.log('');

        console.log(UI.dim('[ ') + UI.white('RESPONSE API') + UI.dim(' ]'));
        console.log(JSON.stringify({
            creator: CREATOR,
            status: 200,
            source: SOURCE,
            data: dataResult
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

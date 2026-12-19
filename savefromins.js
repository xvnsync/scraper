/*
 * Judul : SaveFromIns Instagram Downloader
 * Base URL : https://savefromins.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper downloader Instagram dari SaveFromIns untuk mengambil detail media dan link download video, foto, carousel, serta audio MP3 apabila tersedia dari website. Mendukung URL post, reel, share, dan media Instagram lainnya yang diterima SaveFromIns, lengkap dengan thumbnail, caption, likes, comments, tanggal publish, kualitas, format, dan ukuran file.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const crypto = require("crypto");
const { JSDOM } = require("jsdom");

const creator = "XvnSynC - t.me/luyatiem";
const BASE_URL = "https://savefromins.com/";

function normalizeInstagramUrl(input) {
    if (typeof input !== "string" || !input.trim()) {
        throw new Error("Instagram URL is required");
    }

    let value = input.trim();

    if (!/^https?:\/\//i.test(value)) {
        value = `https://${value}`;
    }

    const url = new URL(value);

    if (!/(^|\.)instagram\.com$/i.test(url.hostname) && !/(^|\.)instagr\.am$/i.test(url.hostname)) {
        throw new Error("URL must use the instagram.com domain");
    }

    return url.href;
}

function toNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
}

function toIsoDate(timestamp) {
    const seconds = toNumber(timestamp);
    return seconds ? new Date(seconds * 1000).toISOString() : null;
}

async function fetchText(url, timeout) {
    const response = await fetch(url, {
        headers: {
            "Accept": "text/html,application/xhtml+xml,application/javascript",
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
        },
        signal: AbortSignal.timeout(timeout)
    });

    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }

    return response.text();
}

function extractSdkConfig(html) {
    const authMatch = html.match(/<meta[^>]*name=["']downloader-sdk-auth["'][^>]*content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']downloader-sdk-auth["']/i);
    const scriptMatch = html.match(/<script[^>]*id=["']downloader-sdk["'][^>]*src=["']([^"']+)["']/i)
        || html.match(/<script[^>]*src=["']([^"']*\/sdk\/js\/sdk\/[^"']+)["']/i)
        || html.match(/["'](https:\/\/web-res\.savefromins\.com\/savefromins-com\/sdk\/js\/sdk\/[^"']+)["']/i);

    if (!authMatch || !scriptMatch) {
        throw new Error("SaveFromIns downloader SDK was not found");
    }

    return {
        auth: authMatch[1],
        scriptUrl: new URL(scriptMatch[1], BASE_URL).href
    };
}

async function createSdkClient(timeout) {
    const html = await fetchText(BASE_URL, timeout);
    const config = extractSdkConfig(html);
    const sdk = await fetchText(config.scriptUrl, timeout);
    const dom = new JSDOM(html, {
        url: BASE_URL,
        runScripts: "dangerously",
        pretendToBeVisual: true
    });
    const { window } = dom;

    window.fetch = (url, options = {}) => fetch(new URL(String(url), BASE_URL), {
        ...options,
        signal: options.signal || AbortSignal.timeout(timeout)
    });
    const globals = {
        WebSocket,
        crypto,
        TextEncoder,
        TextDecoder,
        AbortController,
        AbortSignal
    };

    for (const [name, value] of Object.entries(globals)) {
        try {
            Object.defineProperty(window, name, {
                value,
                configurable: true,
                writable: true
            });
        } catch (error) {
            if (!window[name]) {
                throw error;
            }
        }
    }

    const script = window.document.createElement("script");
    script.textContent = sdk;
    window.document.head.appendChild(script);

    const startedAt = Date.now();

    while (Date.now() - startedAt < timeout) {
        const entry = window.DownloaderSDKs?.[config.auth];

        if (entry?.svs && typeof entry.create === "function") {
            const client = await entry.create({
                commParams: {
                    domain: "savefromins.com"
                }
            });

            return {
                client,
                close: () => window.close()
            };
        }

        await new Promise((resolve) => setTimeout(resolve, 50));
    }

    window.close();
    throw new Error("SaveFromIns downloader SDK failed to load");
}

function normalizeResource(resource, mediaType) {
    const type = String(resource.type || mediaType || "").toLowerCase();
    const format = String(resource.format || "").toLowerCase() || null;

    return {
        type: type === "picture" ? "photo" : type || null,
        format,
        quality: resource.quality || null,
        size: toNumber(resource.size) || null,
        downloadUrl: resource.download_url || null,
        previewUrl: resource.preview_url || null,
        downloadMode: resource.download_mode || null,
        requiresCreateDownload: Boolean(!resource.download_url && resource.resource_content),
        resourceContent: resource.resource_content || null
    };
}

async function resolveResource(client, resource, timeout) {
    if (resource.downloadUrl || !resource.resourceContent) {
        return resource;
    }

    try {
        const created = await client.createDownload({
            request: resource.resourceContent
        });

        if (created?.data?.download_link) {
            return {
                ...resource,
                downloadUrl: created.data.download_link,
                requiresCreateDownload: false
            };
        }

        const taskId = created?.data?.task_id;

        if (!taskId) {
            return resource;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout);
        let downloadUrl = null;

        try {
            await client.watchProgress({ task_id: taskId }, (event) => {
                downloadUrl = event?.download_link || event?.data?.download_link || downloadUrl;
            }, { signal: controller.signal });
        } finally {
            clearTimeout(timer);
        }

        return {
            ...resource,
            downloadUrl,
            requiresCreateDownload: !downloadUrl
        };
    } catch (error) {
        return resource;
    }
}

function removeResourceContent(resource) {
    const { resourceContent, ...result } = resource;
    return result;
}

async function downloadInstagram(input, options = {}) {
    let sdkClient;

    try {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new Error("Options must be an object");
        }

        const url = normalizeInstagramUrl(input);
        const timeout = options.timeout === undefined ? 120000 : toNumber(options.timeout);

        if (!Number.isInteger(timeout) || timeout < 5000 || timeout > 180000) {
            throw new Error("Timeout must be between 5000 and 180000 milliseconds");
        }

        sdkClient = await createSdkClient(timeout);
        const parsed = await sdkClient.client.parseLink({
            origin: "source",
            link: url
        });

        if (!parsed || parsed.status !== 1 || !parsed.data) {
            throw new Error(parsed?.msg || parsed?.status_code || "SaveFromIns could not parse this Instagram URL");
        }

        const data = parsed.data;
        const media = Array.isArray(data.media) ? data.media : [];
        const topResources = Array.isArray(data.resources) ? data.resources : [];
        const resolveDownloads = options.resolveDownloads !== false;

        const normalizedMedia = [];

        for (const item of media) {
            const resources = [];

            for (const resource of item.resources || []) {
                const normalized = normalizeResource(resource, item.type);
                resources.push(resolveDownloads
                    ? await resolveResource(sdkClient.client, normalized, timeout)
                    : normalized);
            }

            normalizedMedia.push({
                id: item.media_id || null,
                type: item.type === "picture" ? "photo" : item.type || null,
                thumbnail: item.thumbnail || null,
                resources: resources.map(removeResourceContent)
            });
        }

        const downloads = {
            video: [],
            photo: [],
            audio: []
        };
        const seen = new Set();
        const allResources = [
            ...normalizedMedia.flatMap((item) => item.resources),
            ...topResources.map((resource) => normalizeResource(resource, resource.type))
        ];

        for (const resource of allResources) {
            const resolved = resolveDownloads && resource.resourceContent
                ? await resolveResource(sdkClient.client, resource, timeout)
                : resource;
            const clean = removeResourceContent(resolved);
            const key = [clean.type, clean.format, clean.quality, clean.downloadUrl].join("|");

            if (seen.has(key)) {
                continue;
            }

            seen.add(key);

            if (clean.type === "video" || clean.format === "mp4") {
                downloads.video.push(clean);
            } else if (clean.type === "photo" || clean.type === "image" || ["jpg", "jpeg", "png", "webp"].includes(clean.format)) {
                downloads.photo.push(clean);
            } else if (clean.type === "audio" || clean.format === "mp3") {
                downloads.audio.push(clean);
            }
        }

        const mediaTypes = [...new Set(normalizedMedia.map((item) => item.type).filter(Boolean))];
        const isCarousel = normalizedMedia.length > 1;

        return {
            creator,
            status: true,
            result: {
                id: data.id || null,
                url,
                type: isCarousel ? "carousel" : mediaTypes[0] || null,
                isCarousel,
                title: data.title || null,
                caption: data.title || null,
                thumbnail: data.thumbnail || null,
                duration: toNumber(data.duration) || null,
                publishedAt: toIsoDate(data.publish_ts),
                author: {
                    uid: data.user_item?.uid || null,
                    nickname: data.user_item?.nickname || null,
                    username: data.user_item?.username || null
                },
                stats: {
                    likes: toNumber(data.like_count),
                    comments: toNumber(data.comment_count)
                },
                comments: Array.isArray(data.comment_items?.items)
                    ? data.comment_items.items.map((comment) => ({
                        username: comment.username || null,
                        text: comment.text || null
                    }))
                    : [],
                media: normalizedMedia,
                downloads
            }
        };
    } catch (error) {
        return {
            creator,
            status: false,
            message: error.name === "TimeoutError" ? "Request timed out" : error.message
        };
    } finally {
        sdkClient?.close();
    }
}

async function scrapeInstagram(input, options = {}) {
    return downloadInstagram(input, options);
}

module.exports = {
    downloadInstagram,
    scrapeInstagram
};

/*
 * Judul : SaveUs Downloader
 * Base URL : https://dl.saveus.biz.id/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper SaveUs Downloader untuk menganalisis URL media dari banyak platform, mengambil detail media, daftar format video dan audio MP3, subtitle yang tersedia, lalu membuat job download dan mengembalikan link file hasil download. Mendukung pilihan tipe video atau audio, formatId, quality, bitrate, trim, HDR, dan stabilisasi video apabila tersedia dari website.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const creator = "XvnSynC - t.me/luyatiem";
const BASE_URL = "https://dl.saveus.biz.id";

function sleep(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function validateUrl(url) {
    if (typeof url !== "string" || !url.trim()) {
        throw new Error("URL is required");
    }

    let parsed;

    try {
        parsed = new URL(url.trim());
    } catch (error) {
        throw new Error("URL is invalid");
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("URL must use HTTP or HTTPS");
    }

    return parsed.toString();
}

function validateOptions(options) {
    if (!options || typeof options !== "object" || Array.isArray(options)) {
        throw new Error("Options must be an object");
    }
}

function getTimeout(options, fallback = 300000) {
    const timeout = options.timeout === undefined ? fallback : Number(options.timeout);

    if (!Number.isInteger(timeout) || timeout < 10000 || timeout > 900000) {
        throw new Error("Timeout must be between 10000 and 900000 milliseconds");
    }

    return timeout;
}

async function requestJson(path, options, timeout) {
    const retryNetwork = Boolean(options.retryNetwork);
    const requestOptions = { ...options };
    delete requestOptions.retryNetwork;

    let response;

    try {
        response = await fetch(`${BASE_URL}${path}`, {
        ...requestOptions,
        headers: {
            "Accept": "application/json",
            "Origin": BASE_URL,
            "Referer": `${BASE_URL}/`,
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
            ...(requestOptions.headers || {})
        },
        signal: AbortSignal.timeout(timeout)
    });
    } catch (error) {
        if (!retryNetwork || error.name === "TimeoutError") {
            throw error;
        }

        await sleep(2000);
        return requestJson(path, { ...options, retryNetwork: false }, timeout);
    }
    const text = await response.text();
    let data = null;

    try {
        data = JSON.parse(text);
    } catch (error) {
        data = null;
    }

    return {
        response,
        data
    };
}

function mapFormat(format) {
    return {
        formatId: format.formatId || null,
        quality: format.quality || null,
        label: format.label || format.displayName || null,
        container: format.container || null,
        size: format.size ?? null,
        sizeEstimated: Boolean(format.sizeEstimated),
        sizeFormatted: format.sizeFormatted || null,
        hasAudio: format.hasAudio ?? null,
        height: format.height ?? null,
        fps: format.fps ?? null,
        bitrate: format.bitrate ?? null
    };
}

function mapAnalysis(url, data) {
    return {
        url,
        sourceUrl: data.url || url,
        platform: data.platform || null,
        title: data.title || null,
        author: data.author || null,
        duration: data.duration ?? null,
        durationFormatted: data.durationFormatted || null,
        thumbnail: data.thumbnail || null,
        thumbnailFallback: data.thumbnailFallback || null,
        videoId: data.videoId || null,
        key: data._key || null,
        videoFormats: Array.isArray(data.videoFormats) ? data.videoFormats.map(mapFormat) : [],
        audioFormats: Array.isArray(data.audioFormats) ? data.audioFormats.map(mapFormat) : [],
        subtitles: Array.isArray(data.subtitles) ? data.subtitles : []
    };
}

async function analyzeMedia(url, options = {}) {
    validateOptions(options);
    const targetUrl = validateUrl(url);
    const timeout = getTimeout(options, 180000);
    let lastError = null;

    for (let attempt = 0; attempt <= 3; attempt++) {
        const { response, data } = await requestJson("/api/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ url: targetUrl }),
            retryNetwork: attempt < 3
        }, Math.min(timeout, 150000));

        const gateway = !data && [502, 503, 504, 524].includes(response.status);
        const pending = Boolean(data && data.pending && !data.success);

        if ((gateway || pending) && attempt < 3) {
            const retryAfter = Number(data?.retryAfter) || (gateway ? 5 : 6);
            await sleep(Math.min(15, Math.max(2, retryAfter)) * 1000);
            continue;
        }

        if (!data || typeof data !== "object") {
            throw new Error(`SaveUs API returned HTTP ${response.status} with a non-JSON response`);
        }

        if (!response.ok || !data.success) {
            lastError = new Error(data.error || data.message || "Failed to analyze URL");
            throw lastError;
        }

        if (!data.data || typeof data.data !== "object") {
            throw new Error("SaveUs API returned an invalid analysis response");
        }

        return mapAnalysis(targetUrl, data.data);
    }

    throw lastError || new Error("Failed to analyze URL");
}

async function analyze(url, options = {}) {
    try {
        return {
            creator,
            status: true,
            result: await analyzeMedia(url, options)
        };
    } catch (error) {
        return {
            creator,
            status: false,
            message: error.name === "TimeoutError" ? "Request timed out" : error.message
        };
    }
}

function selectFormat(analysis, options) {
    const type = options.type || "video";

    if (!["video", "audio"].includes(type)) {
        throw new Error("Type must be video or audio");
    }

    const formats = type === "video" ? analysis.videoFormats : analysis.audioFormats;

    if (!formats.length) {
        throw new Error(`No ${type} formats are available for this URL`);
    }

    if (options.formatId) {
        const selected = formats.find((format) => format.formatId === options.formatId);

        if (!selected) {
            throw new Error(`Format ${options.formatId} is not available for this URL`);
        }

        return { type, format: selected };
    }

    if (options.quality) {
        const quality = String(options.quality).toLowerCase();
        const selected = formats.find((format) => {
            return [format.quality, format.label, format.formatId]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase() === quality);
        });

        if (!selected) {
            throw new Error(`Quality ${options.quality} is not available for this URL`);
        }

        return { type, format: selected };
    }

    if (type === "audio" && options.bitrate) {
        const selected = formats.find((format) => Number(format.bitrate) === Number(options.bitrate));

        if (selected) {
            return { type, format: selected };
        }
    }

    return {
        type,
        format: formats[0]
    };
}

async function download(url, options = {}) {
    try {
        validateOptions(options);
        const timeout = getTimeout(options);
        const analysis = await analyzeMedia(url, options);
        const { type, format } = selectFormat(analysis, options);
        const body = {
            url: analysis.sourceUrl,
            type,
            videoId: analysis.videoId,
            _key: analysis.key,
            bitrate: format.bitrate || options.bitrate || 192,
            formatId: format.formatId
        };

        if (type === "video") {
            body.quality = format.quality;
        }

        if (options.startSeconds !== undefined) {
            body.startSeconds = Number(options.startSeconds);
        }

        if (options.endSeconds !== undefined) {
            body.endSeconds = Number(options.endSeconds);
        }

        if (options.hdr) {
            body.hdr = true;
            body.hdrLevel = options.hdrLevel || "standard";
        }

        if (options.stabilize) {
            body.stabilize = true;
            body.stabStrength = options.stabStrength || "medium";
        }

        if (options.fileName) {
            body.fileName = String(options.fileName).slice(0, 120);
        }

        const started = await requestJson("/api/download/start", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body),
            retryNetwork: true
        }, Math.min(timeout, 30000));

        if (!started.data || typeof started.data !== "object") {
            throw new Error(`SaveUs API returned HTTP ${started.response.status} with a non-JSON response`);
        }

        if (!started.response.ok || !started.data.success || !started.data.jobId) {
            throw new Error(started.data.error || started.data.message || "Failed to start download");
        }

        const jobId = started.data.jobId;
        const downloadUrl = `${BASE_URL}/api/download/file/${encodeURIComponent(jobId)}`;

        if (options.wait === false) {
            return {
                creator,
                status: true,
                result: {
                    ...analysis,
                    type,
                    selectedFormat: format,
                    jobId,
                    downloadUrl,
                    jobStatus: "processing"
                }
            };
        }

        const startedAt = Date.now();
        let failures = 0;

        while (Date.now() - startedAt < timeout) {
            try {
                const status = await requestJson(`/api/download/status/${encodeURIComponent(jobId)}`, {
                    method: "GET",
                    headers: {
                        "Cache-Control": "no-store"
                    }
                }, Math.min(timeout, 30000));

                if (status.response.status === 404) {
                    throw new Error("Download job was not found or has expired");
                }

                if (!status.data || typeof status.data !== "object") {
                    throw new Error(`SaveUs API returned HTTP ${status.response.status} with a non-JSON response`);
                }

                failures = 0;

                if (status.data.type === "done") {
                    return {
                        creator,
                        status: true,
                        result: {
                            ...analysis,
                            type,
                            selectedFormat: format,
                            jobId,
                            downloadUrl,
                            jobStatus: "done",
                            warning: status.data.warning || null
                        }
                    };
                }

                if (status.data.type === "error") {
                    throw new Error(status.data.message || "Download failed");
                }

                if (status.data.type === "cancelled") {
                    throw new Error("Download was cancelled");
                }
            } catch (error) {
                if (error.message.includes("not found") || error.message.includes("Download failed") || error.message.includes("cancelled")) {
                    throw error;
                }

                failures++;

                if (failures >= 40) {
                    throw error;
                }
            }

            await sleep(1500);
        }

        throw new Error("Download timed out");
    } catch (error) {
        return {
            creator,
            status: false,
            message: error.name === "TimeoutError" ? "Request timed out" : error.message
        };
    }
}

async function scrapeDownloader(url, options = {}) {
    return download(url, options);
}

module.exports = {
    analyze,
    download,
    scrapeDownloader
};

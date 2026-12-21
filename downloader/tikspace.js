/**
 * Judul: TikSpace Downloader
 * Base URL: https://tikspace-io.vercel.app/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Mengambil detail video TikTok beserta link download HD, SD, dan MP3 tanpa watermark.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

"use strict";

const creator = "XvnSynC - t.me/luyatiem";
const API_URL = "https://www.tikwm.com/api/";

function absoluteUrl(value) {
    if (!value || typeof value !== "string") {
        return null;
    }
    try {
        return new URL(value, "https://www.tikwm.com").toString();
    } catch {
        return null;
    }
}

function validateTikTokUrl(input) {
    if (typeof input !== "string" || !input.trim()) {
        throw new Error("URL TikTok wajib diisi");
    }
    let url;
    try {
        url = new URL(input.trim());
    } catch {
        throw new Error("URL TikTok tidak valid");
    }
    const host = url.hostname.toLowerCase();
    const allowed = host === "tiktok.com" || host.endsWith(".tiktok.com");
    if (!allowed || !["http:", "https:"].includes(url.protocol)) {
        throw new Error("URL harus berasal dari tiktok.com");
    }
    return url.toString();
}

async function downloadTikTok(input, options = {}) {
    try {
        const targetUrl = validateTikTokUrl(input);
        const timeout = Number(options.timeout) > 0 ? Number(options.timeout) : 20000;
        const apiUrl = new URL(API_URL);
        apiUrl.searchParams.set("hd", "1");
        apiUrl.searchParams.set("url", targetUrl);

        const response = await fetch(apiUrl, {
            headers: {
                "Accept": "application/json",
                "User-Agent": "Mozilla/5.0"
            },
            signal: AbortSignal.timeout(timeout)
        });

        if (!response.ok) {
            throw new Error(`Request failed with HTTP ${response.status}`);
        }

        const json = await response.json();
        if (!json || json.code !== 0 || !json.data) {
            const message = json && json.msg ? String(json.msg) : "Video tidak ditemukan";
            throw new Error(/limit/i.test(message) ? "Terlalu banyak permintaan, coba lagi beberapa detik" : message);
        }

        const data = json.data;
        const hdUrl = absoluteUrl(data.hdplay);
        const sdUrl = absoluteUrl(data.play);
        const audioUrl = absoluteUrl(data.music);
        const images = Array.isArray(data.images) ? data.images.map(absoluteUrl).filter(Boolean) : [];

        if (!hdUrl && !sdUrl && !images.length) {
            throw new Error("Link download tidak tersedia untuk postingan ini");
        }

        return {
            creator,
            status: true,
            result: {
                id: data.id ? String(data.id) : null,
                title: data.title || "",
                cover: absoluteUrl(data.cover),
                duration: Number(data.duration) || 0,
                author: {
                    name: data.author?.nickname || "",
                    username: data.author?.unique_id || "",
                    avatar: absoluteUrl(data.author?.avatar)
                },
                downloads: {
                    hd: hdUrl ? { url: hdUrl, size: Number(data.hd_size) || 0 } : null,
                    sd: sdUrl ? { url: sdUrl, size: Number(data.size) || 0 } : null,
                    mp3: audioUrl ? { url: audioUrl } : null
                },
                images,
                sourceUrl: targetUrl
            }
        };
    } catch (error) {
        return {
            creator,
            status: false,
            message: error.message
        };
    }
}

module.exports = {
    downloadTikTok,
    scrapeTikSpace: downloadTikTok
};

/*
 * Judul : TikTok Profile Scraper
 * Base URL : https://www.tiktok.com/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper profile publik TikTok untuk mengambil informasi pengguna berdasarkan username atau URL profile, termasuk nickname, bio, avatar, bio link, status verified, status private account, tanggal pembuatan akun, followers, following, likes, dan jumlah video.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const creator = "XvnSynC - t.me/luyatiem";

function normalizeUsername(input) {
    if (typeof input !== "string") {
        throw new Error("TikTok username is required");
    }

    let username = input.trim();

    if (/^https?:\/\//i.test(username)) {
        const url = new URL(username);

        if (!/(^|\.)tiktok\.com$/i.test(url.hostname)) {
            throw new Error("URL must use the tiktok.com domain");
        }

        const match = url.pathname.match(/^\/@([^/]+)/);

        if (!match) {
            throw new Error("TikTok profile URL must contain a username");
        }

        username = decodeURIComponent(match[1]);
    }

    username = username.replace(/^@/, "").trim();

    if (!/^[A-Za-z0-9._]{1,30}$/.test(username)) {
        throw new Error("TikTok username contains invalid characters");
    }

    return username;
}

function toNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
}

function toIsoDate(timestamp) {
    const seconds = toNumber(timestamp);

    if (!seconds) {
        return null;
    }

    return new Date(seconds * 1000).toISOString();
}

function extractUniversalData(html) {
    const match = html.match(/<script[^>]*id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i);

    if (!match) {
        throw new Error("TikTok profile data was not found in the page response");
    }

    return JSON.parse(match[1]);
}

async function fetchProfileHtml(username, timeout) {
    const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(username)}`;
    let lastError;

    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const response = await fetch(profileUrl, {
                headers: {
                    "Accept": "text/html,application/xhtml+xml",
                    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
                },
                signal: AbortSignal.timeout(timeout)
            });

            if (response.status === 404) {
                throw new Error("TikTok user was not found");
            }

            if (response.status === 429) {
                throw new Error("TikTok rate limit reached, try again later");
            }

            if (!response.ok) {
                throw new Error(`Request failed with HTTP ${response.status}`);
            }

            const contentType = response.headers.get("content-type") || "";

            if (!contentType.includes("text/html")) {
                throw new Error("Expected an HTML response from TikTok");
            }

            return await response.text();
        } catch (error) {
            lastError = error;

            if (attempt === 2 || /not found|rate limit|Expected an HTML/.test(error.message)) {
                throw error;
            }

            await new Promise((resolve) => setTimeout(resolve, 500));
        }
    }

    throw lastError;
}

async function stalkProfile(input, options = {}) {
    try {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new Error("Options must be an object");
        }

        const username = normalizeUsername(input);
        const timeout = options.timeout === undefined ? 20000 : toNumber(options.timeout);

        if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 60000) {
            throw new Error("Timeout must be between 1000 and 60000 milliseconds");
        }

        const html = await fetchProfileHtml(username, timeout);
        const universalData = extractUniversalData(html);
        const detail = universalData?.__DEFAULT_SCOPE__?.["webapp.user-detail"];
        const userInfo = detail?.userInfo;
        const user = userInfo?.user;
        const stats = userInfo?.statsV2 || userInfo?.stats;

        if (!user || !stats) {
            throw new Error("TikTok user profile is unavailable or the username does not exist");
        }

        return {
            creator,
            status: true,
            result: {
                username: user.uniqueId || username,
                nickname: user.nickname || null,
                bio: user.signature || null,
                avatar: {
                    larger: user.avatarLarger || null,
                    medium: user.avatarMedium || null,
                    thumb: user.avatarThumb || null
                },
                verified: Boolean(user.verified),
                privateAccount: Boolean(user.privateAccount),
                bioLink: user.bioLink?.link || null,
                language: user.language || null,
                createdAt: toIsoDate(user.createTime),
                commerceUser: Boolean(user.commerceUserInfo?.commerceUser),
                ttSeller: Boolean(user.ttSeller),
                openFavorite: Boolean(user.openFavorite),
                profileUrl: `https://www.tiktok.com/@${encodeURIComponent(user.uniqueId || username)}`,
                stats: {
                    followers: toNumber(stats.followerCount),
                    following: toNumber(stats.followingCount),
                    likes: toNumber(stats.heartCount ?? stats.heart),
                    videos: toNumber(stats.videoCount),
                    friends: toNumber(stats.friendCount),
                    digg: toNumber(stats.diggCount)
                }
            }
        };
    } catch (error) {
        return {
            creator,
            status: false,
            message: error.name === "TimeoutError" ? "Request timed out" : error.message
        };
    }
}

async function scrapeProfile(input, options = {}) {
    return stalkProfile(input, options);
}

module.exports = {
    stalkProfile,
    scrapeProfile
};

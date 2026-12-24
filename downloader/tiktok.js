/*
 * Judul: TikTok Downloader
 * Base URL: https://www.tiktok.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Download dan detail video, photo, carousel, dan audio TikTok tanpa watermark langsung dari halaman publik tiktok.com.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function download(url) {
    try {
        if (!url || !/tiktok\.com/.test(url)) throw new Error('URL TikTok tidak valid');
        const response = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(30000)
        });
        if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
        const html = await response.text();
        const match = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)<\/script>/s);
        if (!match) throw new Error('Data video tidak ditemukan');
        const data = JSON.parse(match[1]);
        const detail = data['__DEFAULT_SCOPE__']['webapp.video-detail'];
        if (!detail || !detail.itemInfo) {
            throw new Error('Postingan photo/carousel tidak memuat data item di halaman publik TikTok');
        }
        const item = detail.itemInfo.itemStruct;
        const video = item.video || {};
        const qualities = (video.bitrateInfo || []).map((entry) => ({
            gear: entry.GearName,
            quality: entry.QualityType,
            bitrate: entry.Bitrate,
            url: entry.PlayAddr && entry.PlayAddr.UrlList ? entry.PlayAddr.UrlList[0] : null
        }));
        return {
            creator,
            status: true,
            result: {
                id: item.id,
                type: 'video',
                title: item.desc,
                cover: video.cover,
                duration: video.duration,
                width: video.width,
                height: video.height,
                ratio: video.ratio,
                createdAt: item.createTime ? new Date(Number(item.createTime) * 1000).toISOString() : null,
                author: {
                    id: item.author ? item.author.id : null,
                    username: item.author ? item.author.uniqueId : null,
                    nickname: item.author ? item.author.nickname : null,
                    avatar: item.author ? item.author.avatarLarger : null,
                    verified: item.author ? Boolean(item.author.verified) : false
                },
                stats: {
                    plays: item.stats ? item.stats.playCount : null,
                    likes: item.stats ? item.stats.diggCount : null,
                    comments: item.stats ? item.stats.commentCount : null,
                    shares: item.stats ? item.stats.shareCount : null,
                    collects: item.stats ? item.stats.collectCount : null
                },
                downloads: {
                    noWatermark: video.playAddr || null,
                    download: video.downloadAddr || null,
                    qualities,
                    audio: item.music ? {
                        url: item.music.playUrl,
                        title: item.music.title,
                        author: item.music.authorName,
                        duration: item.music.duration,
                        cover: item.music.coverLarge
                    } : null
                },
                sourceUrl: url
            }
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== TikTok Downloader ===');
    const url = await ask(rl, 'URL TikTok: ');
    console.log(JSON.stringify(await download(url.trim()), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    download
};

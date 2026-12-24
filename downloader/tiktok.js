/*
 * Judul: TikTok Downloader
 * Base URL: https://www.tiktok.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Download dan detail video, photo, carousel, dan audio TikTok tanpa watermark via TikWM API.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function download(url) {
    try {
        if (!url || !/tiktok\.com/.test(url)) throw new Error('URL TikTok tidak valid');
        const response = await fetch(`https://www.tikwm.com/api/?hd=1&url=${encodeURIComponent(url)}`, {
            signal: AbortSignal.timeout(30000)
        });
        if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
        const json = await response.json();
        if (json.code !== 0 || !json.data) throw new Error(json.msg || 'Gagal mengambil data');
        const data = json.data;
        const images = data.images || [];
        return {
            creator,
            status: true,
            result: {
                id: data.id,
                type: images.length > 1 ? 'carousel' : images.length === 1 ? 'photo' : 'video',
                title: data.title,
                cover: data.cover,
                duration: data.duration,
                createdAt: data.create_time ? new Date(data.create_time * 1000).toISOString() : null,
                author: {
                    id: data.author ? data.author.id : null,
                    username: data.author ? data.author.unique_id : null,
                    nickname: data.author ? data.author.nickname : null,
                    avatar: data.author ? data.author.avatar : null
                },
                stats: {
                    plays: data.play_count,
                    likes: data.digg_count,
                    comments: data.comment_count,
                    shares: data.share_count,
                    downloads: data.download_count
                },
                downloads: {
                    hd: data.hdplay ? { url: data.hdplay, size: data.hd_size } : null,
                    sd: data.play ? { url: data.play, size: data.size } : null,
                    watermark: data.wmplay ? { url: data.wmplay, size: data.wm_size } : null,
                    audio: data.music ? { url: data.music, title: data.music_info ? data.music_info.title : null, author: data.music_info ? data.music_info.author : null } : null
                },
                images,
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

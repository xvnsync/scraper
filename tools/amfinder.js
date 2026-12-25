/*
 * Judul: AM Finder
 * Base URL: https://www.tiktok.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Cari link preset Alight Motion dari komentar utama dan balasan video TikTok, scan semua komentar, tampil 10 per halaman.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    Referer: 'https://www.tiktok.com/'
};
const alightRegex = /https?:\/\/(?:www\.)?(?:alightcreative\.com\/am\/share\/[^\s'")>]+|alight\.link\/[^\s'")>]+)/gi;
const urlRegex = /https?:\/\/[^\s'")>]+/gi;
const pageLimit = 10;

async function resolveVideoId(url) {
    const response = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(60000) });
    if (response.body) response.body.cancel().catch(() => {});
    const match = response.url.match(/\/(?:video|photo)\/(\d+)/) || url.match(/(\d{15,22})/);
    if (!match) throw new Error('Gagal mendeteksi ID video dari URL');
    return match[1];
}

async function fetchJson(url) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
    return response.json();
}

function collect(text, type, author, nickname, likes, time, found, results) {
    const matches = text.match(alightRegex) || [];
    const otherLinks = (text.match(urlRegex) || []).filter((item) => !matches.includes(item));
    for (const link of matches) {
        if (found.has(link)) continue;
        found.add(link);
        results.push({ link, type, author, nickname, likes, time, otherLinks });
    }
}

async function find(url, offset = 0) {
    try {
        if (!url) throw new Error('URL TikTok wajib diisi');
        const videoId = await resolveVideoId(url);
        const found = new Set();
        const results = [];
        let cursor = 0;
        let hasMore = true;
        let mainScanned = 0;
        let repliesScanned = 0;
        while (hasMore) {
            const json = await fetchJson(`https://www.tiktok.com/api/comment/list/?aid=1988&app_language=en&app_name=tiktok_web&aweme_id=${videoId}&count=50&cursor=${cursor}`);
            const comments = json.comments || [];
            if (!comments.length) break;
            for (const comment of comments) {
                mainScanned++;
                collect(comment.text || '', 'Komentar Utama', comment.user?.unique_id || 'unknown', comment.user?.nickname || '', comment.digg_count || 0, comment.create_time, found, results);
                if (comment.reply_comment_total > 0) {
                    let replyCursor = 0;
                    let replyMore = true;
                    while (replyMore) {
                        const replyJson = await fetchJson(`https://www.tiktok.com/api/comment/list/reply/?aid=1988&app_language=en&app_name=tiktok_web&item_id=${videoId}&comment_id=${comment.cid}&count=20&cursor=${replyCursor}`);
                        const replies = replyJson.comments || [];
                        if (!replies.length) break;
                        for (const reply of replies) {
                            repliesScanned++;
                            collect(reply.text || '', `Balasan ke @${comment.user?.unique_id || 'user'}`, reply.user?.unique_id || 'unknown', reply.user?.nickname || '', reply.digg_count || 0, reply.create_time, found, results);
                        }
                        replyMore = Boolean(replyJson.has_more);
                        replyCursor = replyJson.cursor ?? replyCursor + replies.length;
                    }
                }
            }
            hasMore = Boolean(json.has_more);
            cursor = json.cursor ?? cursor + comments.length;
        }
        return {
            creator,
            status: true,
            result: {
                videoId,
                url,
                stats: { mainCommentsScanned: mainScanned, repliesScanned, foundCount: results.length },
                totalLinks: results.length,
                offset,
                limit: pageLimit,
                hasNext: (offset + 1) * pageLimit < results.length,
                results: results.slice(offset * pageLimit, offset * pageLimit + pageLimit)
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
    console.log('\n=== AM Finder ===');
    const url = await ask(rl, 'Masukan URL TikTok: ');
    let offset = 0;
    while (true) {
        const data = await find(url.trim(), offset);
        console.log(JSON.stringify(data, null, 2));
        if (!data.status || !data.result.hasNext) break;
        const next = await ask(rl, 'Lihat 10 link berikutnya? (y/n): ');
        if (next.trim().toLowerCase() !== 'y') break;
        offset++;
    }
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    find
};

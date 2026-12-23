/*
 * Judul: Instagram Stalker
 * Base URL: https://www.instagram.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Stalker profil publik Instagram dari username: nama, followers, following, posts, dan foto profil.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

function decodeHtml(text) {
    return String(text || '')
        .replace(/&#064;/g, '@')
        .replace(/&#x2022;/g, '•')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

async function stalker(username) {
    try {
        const clean = String(username).replace(/^@/, '').trim();
        if (!clean) throw new Error('Username wajib diisi');
        const response = await fetch(`https://www.instagram.com/${clean}/`, {
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' },
            signal: AbortSignal.timeout(20000)
        });
        if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
        const html = await response.text();
        const description = decodeHtml((html.match(/property="og:description" content="([^"]+)"/) || [])[1]);
        const title = decodeHtml((html.match(/property="og:title" content="([^"]+)"/) || [])[1]);
        const image = (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || null;
        const stats = description.match(/^([\d.,]+[KMB]?)\s+Followers,\s+([\d.,]+)\s+Following,\s+([\d.,]+)\s+Posts/);
        if (!stats) throw new Error('Profil tidak ditemukan atau tidak publik');
        const name = title.replace(/\s*\(@[^)]+\).*$/, '');
        return {
            creator,
            status: true,
            result: {
                username: clean,
                name,
                followers: stats[1],
                following: stats[2],
                posts: stats[3],
                profilePicture: image ? decodeHtml(image) : null,
                url: `https://www.instagram.com/${clean}/`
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
    console.log('\n=== Instagram Stalker ===');
    const username = await ask(rl, 'Username: ');
    console.log(JSON.stringify(await stalker(username), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    stalker
};

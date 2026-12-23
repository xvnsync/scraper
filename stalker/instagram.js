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
        const pick = (pattern) => {
            const found = html.match(pattern);
            return found ? found[1] : null;
        };
        const bioRaw = pick(/"biography":"((?:[^"\\]|\\.)*)"/);
        let bio = null;
        try {
            bio = bioRaw ? JSON.parse(`"${bioRaw}"`) : null;
        } catch (error) {
            bio = bioRaw;
        }
        const links = [];
        const bioLinksMatch = html.match(/"bio_links":(\[(?:[^\[\]]|\[[^\]]*\])*\])/);
        if (bioLinksMatch) {
            try {
                for (const link of JSON.parse(bioLinksMatch[1])) {
                    let url = link.url || null;
                    if (!url && link.lynx_url) {
                        const parsed = new URL(link.lynx_url);
                        url = parsed.searchParams.get('u');
                    }
                    if (url) links.push({ title: link.title || null, url });
                }
            } catch (error) {
                // abaikan bio_links yang tidak bisa diparse
            }
        }
        const followerCount = pick(/"follower_count":(\d+)/);
        const followingCount = pick(/"following_count":(\d+)/);
        return {
            creator,
            status: true,
            result: {
                id: pick(/"xig_user_by_username":\{"pk":"(\d+)"/),
                username: clean,
                name: pick(/"full_name":"([^"]*)"/) || name,
                bio,
                verified: /"is_verified":true/.test(html),
                isPrivate: /"is_private":true/.test(html),
                followers: followerCount ? Number(followerCount) : stats[1],
                following: followingCount ? Number(followingCount) : stats[2],
                posts: stats[3],
                links,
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

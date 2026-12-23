/*
 * Judul: TikTok Stalker
 * Base URL: https://www.tiktok.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Stalker profil publik TikTok dari username: info akun, bio, verified, followers, following, likes, dan jumlah video.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function stalker(username) {
    try {
        const clean = String(username).replace(/^@/, '').trim();
        if (!clean) throw new Error('Username wajib diisi');
        const response = await fetch(`https://www.tiktok.com/@${clean}`, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(20000)
        });
        if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
        const html = await response.text();
        const match = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)<\/script>/s);
        if (!match) throw new Error('Data profil tidak ditemukan');
        const data = JSON.parse(match[1]);
        const detail = data['__DEFAULT_SCOPE__']['webapp.user-detail'];
        if (!detail || !detail.userInfo) throw new Error('User tidak ditemukan');
        const user = detail.userInfo.user;
        const stats = detail.userInfo.statsV2 || detail.userInfo.stats || {};
        return {
            creator,
            status: true,
            result: {
                id: user.id,
                username: user.uniqueId,
                nickname: user.nickname,
                bio: user.signature,
                verified: Boolean(user.verified),
                isPrivate: Boolean(user.privateAccount),
                region: user.region || null,
                language: user.language || null,
                followers: Number(stats.followerCount || 0),
                following: Number(stats.followingCount || 0),
                likes: Number(stats.heartCount || stats.heart || 0),
                videos: Number(stats.videoCount || 0),
                friends: Number(stats.friendCount || 0),
                avatar: user.avatarLarger || user.avatarMedium || null,
                bioLink: user.bioLink ? user.bioLink.link : null,
                url: `https://www.tiktok.com/@${user.uniqueId}`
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
    console.log('\n=== TikTok Stalker ===');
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

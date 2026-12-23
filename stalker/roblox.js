/*
 * Judul: Roblox Stalker
 * Base URL: https://roblox.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Stalker profil Roblox dari username: info akun, avatar, friends, followers, groups, dan presence.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function fetchJson(url, options = {}) {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
            if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
            return response.json();
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError;
}

async function stalker(username) {
    try {
        const clean = String(username).replace(/^@/, '').trim();
        if (!clean) throw new Error('Username wajib diisi');
        const lookup = await fetchJson('https://users.roblox.com/v1/usernames/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usernames: [clean], excludeBannedUsers: false })
        });
        const found = lookup.data && lookup.data[0];
        if (!found) throw new Error('User tidak ditemukan');
        const id = found.id;
        const [profile, avatar, friends, followers, following, groups, presence] = await Promise.all([
            fetchJson(`https://users.roblox.com/v1/users/${id}`),
            fetchJson(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${id}&size=420x420&format=Png&isCircular=false`),
            fetchJson(`https://friends.roblox.com/v1/users/${id}/friends/count`),
            fetchJson(`https://friends.roblox.com/v1/users/${id}/followers/count`),
            fetchJson(`https://friends.roblox.com/v1/users/${id}/followings/count`),
            fetchJson(`https://groups.roblox.com/v2/users/${id}/groups/roles`),
            fetchJson('https://presence.roblox.com/v1/presence/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userIds: [id] })
            }).catch(() => ({ userPresences: [] }))
        ]);
        const presenceData = (presence.userPresences || [])[0] || {};
        return {
            creator,
            status: true,
            result: {
                id,
                username: profile.name,
                displayName: profile.displayName,
                description: profile.description,
                created: profile.created,
                isBanned: profile.isBanned,
                verified: Boolean(found.hasVerifiedBadge),
                avatar: avatar.data && avatar.data[0] ? avatar.data[0].imageUrl : null,
                friends: friends.count,
                followers: followers.count,
                following: following.count,
                groups: (groups.data || []).map((item) => ({
                    name: item.group.name,
                    role: item.role.name,
                    members: item.group.memberCount
                })),
                presence: {
                    type: presenceData.userPresenceType,
                    lastLocation: presenceData.lastLocation,
                    lastOnline: presenceData.lastOnline
                },
                url: `https://www.roblox.com/users/${id}/profile`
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
    console.log('\n=== Roblox Stalker ===');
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

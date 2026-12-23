/*
 * Judul: YouTube Stalker
 * Base URL: https://www.youtube.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Stalker channel publik YouTube dari handle: nama, channel ID, subscribers, videos, deskripsi, dan avatar.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function stalker(handle) {
    try {
        const clean = String(handle).replace(/^@/, '').trim();
        if (!clean) throw new Error('Handle wajib diisi');
        const response = await fetch(`https://www.youtube.com/@${clean}/about`, {
            headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-US' },
            signal: AbortSignal.timeout(20000)
        });
        if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
        const html = await response.text();
        const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
        if (!match) throw new Error('Data channel tidak ditemukan');
        const data = JSON.parse(match[1]);
        const meta = data.metadata && data.metadata.channelMetadataRenderer;
        if (!meta) throw new Error('Channel tidak ditemukan');
        const rows = data.header.pageHeaderRenderer.content.pageHeaderViewModel.metadata.contentMetadataViewModel.metadataRows || [];
        const texts = [];
        for (const row of rows) {
            for (const part of row.metadataParts || []) {
                if (part.text && part.text.content) texts.push(part.text.content);
            }
        }
        const findAbout = (obj) => {
            if (!obj || typeof obj !== 'object') return null;
            if (obj.aboutChannelViewModel) return obj.aboutChannelViewModel;
            for (const value of Object.values(obj)) {
                const found = findAbout(value);
                if (found) return found;
            }
            return null;
        };
        const about = findAbout(data) || {};
        const avatar = meta.avatar && meta.avatar.thumbnails && meta.avatar.thumbnails.length
            ? meta.avatar.thumbnails[meta.avatar.thumbnails.length - 1].url
            : null;
        return {
            creator,
            status: true,
            result: {
                channelId: meta.externalId,
                handle: `@${clean}`,
                name: meta.title,
                description: meta.description || null,
                keywords: meta.keywords || null,
                subscribers: about.subscriberCountText || null,
                videos: about.videoCountText || null,
                totalViews: about.viewCountText || null,
                country: about.country || null,
                joined: about.joinedDateText ? about.joinedDateText.content : null,
                avatar,
                url: `https://www.youtube.com/@${clean}`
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
    console.log('\n=== YouTube Stalker ===');
    const handle = await ask(rl, 'Handle: ');
    console.log(JSON.stringify(await stalker(handle), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    stalker
};

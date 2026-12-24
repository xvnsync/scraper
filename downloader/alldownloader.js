/*
 * Judul: All Media Downloader
 * Base URL: https://rizzuy.web.id/tools/alldownloader
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Download media dan detail video dari 20+ platform via Indrakarsa All Media Downloader.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const baseUrl = 'https://rizzuy.web.id';

async function download(url) {
    try {
        if (!url) throw new Error('URL wajib diisi');
        const page = await fetch(`${baseUrl}/tools/alldownloader`, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(60000)
        });
        const cookie = (page.headers.get('set-cookie') || '').split(';')[0];
        const response = await fetch(`${baseUrl}/api/tools/downloader/info`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0',
                Origin: baseUrl,
                Referer: `${baseUrl}/tools/alldownloader`,
                Cookie: cookie,
                'Sec-Fetch-Site': 'same-origin',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Dest': 'empty'
            },
            body: JSON.stringify({ url }),
            signal: AbortSignal.timeout(120000)
        });
        const json = await response.json();
        if (!json.ok) throw new Error(json.error || `Request failed with HTTP ${response.status}`);
        const data = json.data;
        return {
            creator,
            status: true,
            result: {
                platform: data.platform,
                url: data.url,
                title: data.title,
                uploader: data.uploader,
                duration: data.duration,
                durationLabel: data.durationLabel,
                thumbnail: data.thumbnail,
                options: (data.options || []).map((option) => ({
                    id: option.id,
                    kind: option.kind,
                    label: option.label,
                    detail: option.detail,
                    ext: option.ext,
                    directUrl: option.directUrl || null,
                    downloadUrl: `${baseUrl}/api/tools/downloader/file?url=${encodeURIComponent(url)}&option=${encodeURIComponent(option.id)}`
                }))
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
    console.log('\n=== All Media Downloader ===');
    const url = await ask(rl, 'URL media: ');
    console.log(JSON.stringify(await download(url.trim()), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    download
};

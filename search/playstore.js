/*
 * Judul: Play Store
 * Base URL: https://play.google.com/store
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Cari aplikasi dan ambil detail aplikasi dari Google Play Store.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36' };

function cleanText(html) {
    return html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

async function fetchPage(url) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
    return response.text();
}

async function search(query, limit = 10) {
    try {
        if (!query) throw new Error('Query wajib diisi');
        const html = await fetchPage(`https://play.google.com/store/search?q=${encodeURIComponent(query)}&c=apps&hl=id`);
        const ids = [...html.matchAll(/\/store\/apps\/details\?id=([a-zA-Z0-9_.]+)/g)]
            .map((match) => match[1])
            .filter((value, index, array) => array.indexOf(value) === index)
            .slice(0, limit);
        const results = [];
        for (const id of ids) {
            const detailResult = await detail(id);
            if (detailResult.status) results.push(detailResult.result);
        }
        return { creator, status: true, result: { query, results } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function detail(packageId) {
    try {
        if (!packageId) throw new Error('Package ID wajib diisi');
        const html = await fetchPage(`https://play.google.com/store/apps/details?id=${encodeURIComponent(packageId)}&hl=id`);
        const title = (html.match(/<meta property="og:title" content="([^"]+)"/) || [])[1] || null;
        const description = (html.match(/<meta property="og:description" content="([^"]+)"/) || [])[1] || null;
        const image = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || null;
        const developer = cleanText((html.match(/class="Vbfug[^"]*"[^>]*>([\s\S]*?)<\/a>/) || [])[1] || '') || null;
        const rating = (html.match(/aria-label="Diberi rating ([\d,]+) bintang/) || html.match(/aria-label="Rated ([\d.]+) stars/) || [])[1] || null;
        const downloads = (html.match(/class="ClM7O">([^<]+)<\/div><div class="g1rdde">(?:Download|Downloads)/) || [])[1] || null;
        const categories = [...html.matchAll(/\/store\/apps\/category\/([A-Z_]+)/g)].map((match) => match[1]);
        const category = categories.find((item) => item !== 'FAMILY') || categories[0] || null;
        const screenshots = [...html.matchAll(/https:\/\/play-lh\.googleusercontent\.com\/[A-Za-z0-9_-]+=w526-h296[^"\\]*/g)]
            .map((match) => match[0])
            .filter((value, index, array) => array.indexOf(value) === index)
            .slice(0, 10);
        const price = /Gratis|Free/.test(html) ? 'Gratis' : null;
        const reviews = (html.match(/class="g1rdde">([\d.,]+[KMB]? (?:ulasan|reviews))</) || [])[1] || null;
        return {
            creator,
            status: true,
            result: {
                packageId,
                title: title ? title.replace(/ - Aplikasi di Google Play$/, '').replace(/ - Apps on Google Play$/, '') : null,
                developer,
                rating,
                downloads,
                reviews,
                description,
                category,
                price,
                image,
                screenshots,
                url: `https://play.google.com/store/apps/details?id=${packageId}`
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
    console.log('\n=== Play Store ===\n1. Search\n2. Detail');
    const menu = await ask(rl, 'Pilih menu: ');
    const input = await ask(rl, menu.trim() === '2' ? 'Package ID: ' : 'Query: ');
    const result = menu.trim() === '2' ? await detail(input.trim()) : await search(input.trim(), 5);
    console.log(JSON.stringify(result, null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    search,
    detail
};

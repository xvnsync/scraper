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
    return html
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/[^\S\n]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function metaContent(html, property) {
    const match = html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)="${property}"[^>]+content="([^"]*)"`))
        || html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name|itemprop)="${property}"`));
    return match ? cleanText(match[1]) : null;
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
        const title = metaContent(html, 'og:title');
        const shortDescription = metaContent(html, 'og:description');
        const image = metaContent(html, 'og:image');
        const descriptionHtml = (html.match(/<div class="bARER" data-g-id="description"[^>]*>([\s\S]*?)<\/div><div class="za5NB">/) || [])[1] || '';
        const description = cleanText(descriptionHtml) || shortDescription;
        const developerMatch = html.match(/class="Vbfug[^"]*"><a href="([^"]+)"><span>([^<]+)<\/span>/);
        const developer = developerMatch ? cleanText(developerMatch[2]) : null;
        const developerUrl = developerMatch ? `https://play.google.com${developerMatch[1].replace(/&amp;/g, '&')}` : null;
        const rating = (html.match(/aria-label="Diberi rating ([\d,]+) bintang/) || html.match(/aria-label="Rated ([\d.]+) stars/) || [])[1] || null;
        const reviews = (html.match(/class="g1rdde">([\d.,]+\s*(?:jt|rb|K|M|B)?\s*(?:ulasan|reviews))<\/div>/) || [])[1] || null;
        const downloads = (html.match(/class="ClM7O">([^<]+)<\/div><div class="g1rdde">(?:Download|Downloads)/) || [])[1] || null;
        const contentRating = (html.match(/itemprop="contentRating"><span>([^<]+)<\/span>/) || [])[1] || null;
        const categoryMatch = html.match(/itemprop="genre">[\s\S]*?aria-hidden="true">([^<]+)<\/span><a[^>]+href="\/store\/apps\/category\/([A-Z_]+)"/);
        const category = categoryMatch ? categoryMatch[2] : null;
        const categoryName = categoryMatch ? cleanText(categoryMatch[1]) : null;
        const screenshots = [...html.matchAll(/data-screenshot-index="\d+"[\s\S]*?<img src="(https:\/\/play-lh\.googleusercontent\.com\/[^"]+)"/g)]
            .map((match) => match[1])
            .filter((value, index, array) => array.indexOf(value) === index);
        const priceValue = metaContent(html, 'price');
        const price = priceValue === '0' ? 'Gratis' : priceValue;
        const updated = (html.match(/class="lXlx5">(?:Diupdate pada|Updated on)<\/div><div class="xg1aie">([^<]+)<\/div>/) || [])[1] || null;
        const inAppPurchases = /Pembelian dalam aplikasi|In-app purchases/.test(html);
        const containsAds = /Berisi iklan|Contains ads/.test(html);
        return {
            creator,
            status: true,
            result: {
                packageId,
                title: title ? title.replace(/ - Aplikasi di Google Play$/, '').replace(/ - Apps on Google Play$/, '') : null,
                developer,
                developerUrl,
                rating,
                reviews,
                downloads,
                contentRating,
                category,
                categoryName,
                price,
                inAppPurchases,
                containsAds,
                updated,
                shortDescription,
                description,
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

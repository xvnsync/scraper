/*
 * Judul: Donghive Donghua
 * Base URL: https://donghive.vip
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Ambil home, search, detail, dan schedule donghua dari Donghive.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const baseUrl = 'https://donghive.vip';

function clean(value) {
    return String(value || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
}

async function fetchPage(url) {
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36' }, signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
}

function parseList(html) {
    const items = [];
    const seen = new Set();
    for (const match of html.matchAll(/<div class="bsx">([\s\S]*?)<\/div>\s*<\/div>/g)) {
        const block = match[1];
        const link = (block.match(/href="(https:\/\/donghive\.vip\/[^"]+)"/) || [])[1];
        if (!link || seen.has(link)) continue;
        seen.add(link);
        items.push({
            title: clean((block.match(/title="([^"]+)"/) || [])[1] || (block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1]),
            episode: clean((block.match(/class="epx"[^>]*>([\s\S]*?)<\/span>/) || [])[1]),
            type: clean((block.match(/class="typez[^"]*"[^>]*>([\s\S]*?)<\/span>/) || [])[1]),
            rating: clean((block.match(/class="numscore"[^>]*>([\s\S]*?)<\/div>/) || [])[1]),
            thumbnail: (block.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null,
            url: link
        });
    }
    return items;
}

async function home(page = 1, limit = 10) {
    try {
        const html = await fetchPage(page > 1 ? `${baseUrl}/page/${page}/` : `${baseUrl}/`);
        const items = parseList(html);
        if (!items.length) throw new Error('Data home tidak ditemukan');
        const sliced = items.slice(0, Math.max(1, limit));
        return { creator, status: true, result: { page, limit, total: sliced.length, totalAvailable: items.length, items: sliced } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function search(query) {
    try {
        if (!query) throw new Error('Query wajib diisi');
        const html = await fetchPage(`${baseUrl}/?s=${encodeURIComponent(query)}`);
        const items = parseList(html);
        if (!items.length) throw new Error('Hasil tidak ditemukan');
        return { creator, status: true, result: { query, total: items.length, items } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function detail(url) {
    try {
        if (!url || !url.includes('donghive.vip')) throw new Error('URL Donghive wajib diisi');
        const html = await fetchPage(url);
        const episodes = [];
        for (const match of html.matchAll(/href="(https:\/\/donghive\.vip\/[^"]*episode[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
            episodes.push({ title: clean(match[2]), url: match[1] });
        }
        return {
            creator,
            status: true,
            result: {
                title: clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]),
                synopsis: clean((html.match(/class="entry-content[^"]*"[^>]*>([\s\S]*?)<\/div>/) || [])[1]),
                thumbnail: (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || null,
                genres: [...new Set([...html.matchAll(/href="https:\/\/donghive\.vip\/genres\/[^"]+"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => clean(match[1])))],
                status: clean((html.match(/Status:\s*<\/b>\s*([^<]+)/) || [])[1]),
                studio: clean((html.match(/Studio:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
                network: clean((html.match(/Network:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
                type: clean((html.match(/Type:\s*<\/b>\s*([^<]+)/) || [])[1]),
                totalEpisodes: clean((html.match(/Episodes:\s*<\/b>\s*([^<]+)/) || [])[1]),
                released: clean((html.match(/Released:\s*<\/b>\s*([^<]+)/) || [])[1]),
                country: clean((html.match(/Country:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
                updatedOn: clean((html.match(/Updated on:\s*<\/b>([\s\S]*?)<\/span>/) || [])[1]),
                episodes: episodes.slice(0, 100),
                url
            }
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function schedule() {
    try {
        const html = await fetchPage(`${baseUrl}/schedule/`);
        const items = parseList(html);
        return { creator, status: true, result: { total: items.length, items } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function genres() {
    try {
        const html = await fetchPage(`${baseUrl}/`);
        const list = [...new Map([...html.matchAll(/href="(https:\/\/donghive\.vip\/genres\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => [match[1], { name: clean(match[2]), url: match[1] }])).values()];
        return { creator, status: true, result: { total: list.length, genres: list } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function ongoing(page = 1) {
    try {
        const html = await fetchPage(`${baseUrl}/ongoing/${page > 1 ? `page/${page}/` : ''}`);
        const items = parseList(html);
        const sliced = items.slice(0, Math.max(1, limit));
        return { creator, status: true, result: { page, limit, total: sliced.length, totalAvailable: items.length, items: sliced } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== Donghive ===\n1. Home\n2. Search\n3. Detail\n4. Schedule');
    const choice = await ask(rl, 'Pilih menu: ');
    let result;
    if (choice.trim() === '2') result = await search(await ask(rl, 'Query: '));
    else if (choice.trim() === '3') result = await detail(await ask(rl, 'URL detail: '));
    else if (choice.trim() === '4') result = await schedule();
    else result = await home();
    console.log(JSON.stringify(result, null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    home,
    search,
    detail,
    schedule,
    genres,
    ongoing
};

/*
 * Judul: Bing Search
 * Base URL: https://www.bing.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Cari web, berita/informasi, dan gambar lewat Bing.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36' };

function cleanText(html) {
    return html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}

async function fetchPage(url) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
    return response.text();
}

async function search(query, limit = 10) {
    try {
        if (!query) throw new Error('Query wajib diisi');
        const html = await fetchPage(`https://www.bing.com/search?q=${encodeURIComponent(query)}&count=${limit}`);
        const results = [];
        const pattern = /<li class="b_algo"[^>]*>([\s\S]*?)(?=<li class="b_algo"|<\/ol>)/g;
        let match;
        while ((match = pattern.exec(html)) !== null && results.length < limit) {
            const block = match[1];
            const link = block.match(/<h2[^>]*><a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h2>/);
            if (!link) continue;
            const snippet = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
            let url = link[1].replace(/&amp;/g, '&');
            const encoded = url.match(/[?&]u=a1([^&]+)/);
            if (encoded) {
                try { url = Buffer.from(encoded[1], 'base64').toString('utf8'); } catch {}
            }
            results.push({
                title: cleanText(link[2]),
                url,
                snippet: snippet ? cleanText(snippet[1]) : ''
            });
        }
        const total = (html.match(/class="sb_count"[^>]*>([^<]+)</) || [])[1] || null;
        return { creator, status: true, result: { query, total, results } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function images(query, limit = 10) {
    try {
        if (!query) throw new Error('Query wajib diisi');
        const html = await fetchPage(`https://www.bing.com/images/search?q=${encodeURIComponent(query)}`);
        const results = [];
        const pattern = /m="\{&quot;([^"]+?)\}"/g;
        let match;
        while ((match = pattern.exec(html)) !== null && results.length < limit) {
            try {
                const data = JSON.parse('{"' + match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&') + '}');
                if (data.murl) {
                    results.push({ title: data.t || '', imageUrl: data.murl, thumbnail: data.turl || null, sourceUrl: data.purl || null });
                }
            } catch {}
        }
        return { creator, status: true, result: { query, results } };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== Bing Search ===\n1. Search Web\n2. Search Image');
    const menu = await ask(rl, 'Pilih menu: ');
    const query = await ask(rl, 'Query: ');
    const result = menu.trim() === '2' ? await images(query.trim()) : await search(query.trim());
    console.log(JSON.stringify(result, null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    search,
    images
};

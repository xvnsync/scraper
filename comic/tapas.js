/*
 * Judul: Tapas
 * Base URL: https://m.tapas.io/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Home, search, detail series, dan genres Tapas web comics & novels.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function fetchText(url) {
    const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
    return response.text();
}

async function home(limit = 10) {
    try {
        const html = await fetchText('https://m.tapas.io/');
        const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
        if (!match) throw new Error('Data home tidak ditemukan');
        const data = JSON.parse(match[1]);
        const queries = (data.props.pageProps.dehydratedState || {}).queries || [];
        const sections = [];
        for (const query of queries) {
            const state = query.state && query.state.data;
            if (state && Array.isArray(state.sections)) {
                for (const section of state.sections) {
                    sections.push({
                        title: section.title || section.name || null,
                        items: (section.items || section.series || []).slice(0, limit).map((item) => ({
                            id: item.id || item.seriesId || null,
                            title: item.title || item.name || null,
                            thumbnail: item.thumbnail || item.thumb || item.image || null,
                            url: item.permalink ? `https://tapas.io/series/${item.permalink}` : null
                        }))
                    });
                }
            }
        }
        const titles = [...html.matchAll(/story-a\.tapas\.io[^"]*\/([A-Za-z0-9_]+)"/g)].map((m) => m[1]);
        return {
            creator,
            status: true,
            result: {
                sections: sections.filter((s) => s.items.length),
                spotlight: [...new Set(titles)].slice(0, limit)
            }
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function search(query, limit = 10) {
    try {
        if (!query) throw new Error('Query wajib diisi');
        const html = await fetchText(`https://tapas.io/search?q=${encodeURIComponent(query)}`);
        const links = [...new Set([...html.matchAll(/href="(\/series\/[^"]+)"/g)].map((m) => m[1]))];
        return {
            creator,
            status: true,
            result: links.slice(0, limit).map((link) => ({
                slug: link.replace('/series/', ''),
                url: `https://tapas.io${link}`
            }))
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function detail(slug) {
    try {
        const clean = String(slug).replace(/^https?:\/\/[^/]+\/series\//, '').replace(/^\//, '');
        const html = await fetchText(`https://tapas.io/series/${clean}`);
        const title = (html.match(/<title>(.*?)<\/title>/) || [])[1] || null;
        const image = (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || null;
        return {
            creator,
            status: true,
            result: {
                slug: clean,
                title: title ? title.replace(/\s*\|\s*Tapas.*$/, '').replace(/^Read\s+/, '') : null,
                thumbnail: image,
                url: `https://tapas.io/series/${clean}`
            }
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function genres() {
    return {
        creator,
        status: true,
        result: ['Romance', 'Fantasy', 'Action', 'Drama', 'Comedy', 'Slice of Life', 'Horror', 'Mystery', 'Sci-Fi', 'BL', 'GL', 'School', 'Sports', 'Supernatural']
    };
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== Tapas ===');
    console.log('1. Home');
    console.log('2. Search');
    console.log('3. Detail Series');
    console.log('4. Genres');
    const choice = (await ask(rl, '\nPilih menu: ')).trim();
    let result;
    if (choice === '1') result = await home();
    else if (choice === '2') result = await search(await ask(rl, 'Query: '));
    else if (choice === '3') result = await detail(await ask(rl, 'Slug/URL series: '));
    else if (choice === '4') result = await genres();
    else result = { creator, status: false, message: 'Menu tidak valid' };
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
    genres
};

/*
 * Judul: MLBB Stalk
 * Base URL: https://play.google.com/store/apps/details?id=com.mobile.legends
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Cek nickname dan country akun Mobile Legends dari ID dan server.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function stalker(id, server) {
    try {
        if (!id || !server) throw new Error('ID dan server wajib diisi, contoh: 1684274205 (18140)');
        const response = await fetch(`https://api.isan.eu.org/nickname/ml?id=${encodeURIComponent(id)}&zone=${encodeURIComponent(server)}`, { signal: AbortSignal.timeout(60000) });
        const json = await response.json();
        if (!json.success) throw new Error('Akun tidak ditemukan');
        return {
            creator,
            status: true,
            result: {
                id: json.id,
                server: json.server,
                nickname: json.name,
                country: json.country,
                game: json.game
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
    console.log('\n=== MLBB Stalk ===');
    const input = await ask(rl, 'ID (Server): ');
    const match = input.match(/(\d+)\s*\(?(\d+)\)?/);
    console.log(JSON.stringify(await stalker(match?.[1], match?.[2]), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    stalker
};

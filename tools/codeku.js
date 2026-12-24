/*
 * Judul: ShareCodeKu Auto Register + Create Code
 * Base URL: https://sharecodeku.vercel.app/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Buat akun ShareCodeKu acak dan publish kode publik, bisa diulang sampai 100 akun dengan jeda 2 detik.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const crypto = require('crypto');
const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const baseUrl = 'https://sharecodeku.vercel.app';

function sleep(ms) {
    return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function runOnce(prefix, title, code) {
    const username = prefix + Math.floor(1000 + Math.random() * 9000);
    const password = crypto.randomBytes(4).toString('base64url').slice(0, 6);
    const register = await fetch(`${baseUrl}/api/auth?action=register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        signal: AbortSignal.timeout(60000)
    });
    const registerJson = await register.json();
    if (!registerJson.status) throw new Error(registerJson.message || 'Register gagal');
    const cookie = (register.headers.getSetCookie() || []).map((item) => item.split(';')[0]).join('; ');
    const response = await fetch(`${baseUrl}/api/codes?action=create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
            title,
            author: 'XvnSynC',
            language: 'javascript',
            category: 'Plugin Bot',
            tags: [],
            description: '',
            code,
            visibility: 'public',
            expires: 'never'
        }),
        signal: AbortSignal.timeout(60000)
    });
    const json = await response.json();
    if (!json.status) throw new Error(json.message || 'Buat kode gagal');
    return {
        username,
        password,
        codeId: json.result.id,
        url: `${baseUrl}/code/${json.result.id}`
    };
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== ShareCodeKu Auto ===');
    const prefix = (await ask(rl, 'Masukan Username: ')).trim() || 'melvin';
    const title = (await ask(rl, 'Masukan Judul Code: ')).trim();
    const code = (await ask(rl, 'Masukan Isi Code: ')).trim();
    let count = parseInt((await ask(rl, 'Masukan Jumlah: ')).trim(), 10) || 1;
    if (count > 100) count = 100;
    rl.close();
    const results = [];
    for (let index = 0; index < count; index++) {
        try {
            const result = await runOnce(prefix, title, code);
            results.push(result);
            console.log(`[${index + 1}/${count}] ${result.username} | ${result.password} | ${result.url}`);
        } catch (error) {
            console.log(`[${index + 1}/${count}] Gagal: ${error.message}`);
        }
        if (index < count - 1) await sleep(2000);
    }
    console.log(JSON.stringify({ creator, status: true, result: results }, null, 2));
}

if (require.main === module) {
    main();
}

module.exports = {
    runOnce
};

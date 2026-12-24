/*
 * Judul: ShareCodeKu Register
 * Base URL: https://sharecodeku.vercel.app/register
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Buat akun ShareCodeKu tanpa email, username dan password acak.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const crypto = require('crypto');
const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function register(prefix = 'melvin') {
    try {
        const username = prefix + Math.floor(1000 + Math.random() * 9000);
        const password = crypto.randomBytes(6).toString('base64url');
        const response = await fetch('https://sharecodeku.vercel.app/api/auth?action=register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
            signal: AbortSignal.timeout(60000)
        });
        const json = await response.json();
        if (!json.status) throw new Error(json.message || `Request failed with HTTP ${response.status}`);
        return {
            creator,
            status: true,
            result: {
                username,
                password,
                createdAt: json.result.user.createdAt
            }
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function createCode(username, password, data) {
    try {
        const login = await fetch('https://sharecodeku.vercel.app/api/auth?action=login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
            signal: AbortSignal.timeout(60000)
        });
        if (!login.ok) throw new Error('Login gagal');
        const cookie = (login.headers.getSetCookie() || []).map((item) => item.split(';')[0]).join('; ');
        const response = await fetch('https://sharecodeku.vercel.app/api/codes?action=create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookie },
            body: JSON.stringify({
                title: data.title,
                author: data.author || 'XvnSynC',
                language: data.language || 'javascript',
                category: data.category || 'Plugin Bot',
                tags: data.tags || [],
                description: data.description || '',
                code: data.code,
                visibility: data.visibility || 'public',
                expires: data.expires || 'never'
            }),
            signal: AbortSignal.timeout(60000)
        });
        const json = await response.json();
        if (!json.status) throw new Error(json.message || `Request failed with HTTP ${response.status}`);
        return { creator, status: true, result: json.result };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== ShareCodeKu Register ===');
    const prefix = await ask(rl, 'Prefix username (default melvin): ');
    console.log(JSON.stringify(await register(prefix.trim() || 'melvin'), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    register,
    createCode
};

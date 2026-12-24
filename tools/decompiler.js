/*
 * Judul: Decompiler
 * Base URL: https://www.decompiler.com/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Upload file JAR/APK/class ke decompiler.com dan ambil URL hasil decompile-nya.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function decompile(filePath) {
    try {
        if (!filePath || !fs.existsSync(filePath)) throw new Error('File tidak ditemukan');
        const fileName = path.basename(filePath);
        const form = new FormData();
        form.append('file', new Blob([fs.readFileSync(filePath)]), fileName);
        const response = await fetch('https://www.decompiler.com/upload', {
            method: 'POST',
            body: form,
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(300000)
        });
        if (!response.ok) throw new Error(`Request failed with HTTP ${response.status}`);
        const resultUrl = (await response.text()).trim();
        if (!resultUrl.startsWith('https://www.decompiler.com/')) {
            throw new Error(resultUrl || 'Upload gagal');
        }
        return {
            creator,
            status: true,
            result: {
                fileName,
                fileSize: fs.statSync(filePath).size,
                resultUrl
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
    console.log('\n=== Decompiler ===');
    const filePath = await ask(rl, 'Path file (jar/apk/class): ');
    console.log(JSON.stringify(await decompile(filePath.trim()), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    decompile
};

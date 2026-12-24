/*
 * Judul: Chalxz Uploader
 * Base URL: https://uploader.chalxz.my.id/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Upload file ke Chalxz Uploader dan ambil URL hasil upload-nya. Maksimal 20 file sekaligus, semua tipe file didukung.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

async function upload(filePaths) {
    try {
        const paths = Array.isArray(filePaths) ? filePaths : [filePaths];
        if (!paths.length) throw new Error('File wajib diisi');
        if (paths.length > 20) throw new Error('Maksimal 20 file sekaligus');
        const form = new FormData();
        for (const filePath of paths) {
            if (!fs.existsSync(filePath)) throw new Error(`File tidak ditemukan: ${filePath}`);
            form.append('files', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
        }
        const response = await fetch('https://uploader.chalxz.my.id/api/upload', {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(300000)
        });
        const json = await response.json();
        if (!response.ok || !json.ok) throw new Error(json.error || `Request failed with HTTP ${response.status}`);
        return {
            creator,
            status: true,
            result: {
                files: json.files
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
    console.log('\n=== Chalxz Uploader ===');
    const filePath = await ask(rl, 'Path file: ');
    console.log(JSON.stringify(await upload(filePath.trim()), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    upload
};

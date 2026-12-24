/*
 * Judul: Nano Banana Editor
 * Base URL: https://unwatermark.ai/nano-banana-editor/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Edit gambar dengan AI Nano Banana dari Unwatermark berdasarkan prompt.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const baseUrl = 'https://api.unwatermark.ai/api/web/v1/photo-editor-nano-banana';

function headers() {
    return { 'Product-Code': '067003', 'Product-Serial': crypto.randomUUID() };
}

function sleep(ms) {
    return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function edit(filePath, prompt, ratio = 'match_input_image') {
    try {
        if (!filePath || !fs.existsSync(filePath)) throw new Error('Foto tidak ditemukan');
        if (!prompt) throw new Error('Prompt wajib diisi');
        const form = new FormData();
        form.append('target_images', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
        form.append('prompt', prompt);
        form.append('ratio', ratio);
        const create = await fetch(`${baseUrl}/create-job`, {
            method: 'POST',
            headers: headers(),
            body: form,
            signal: AbortSignal.timeout(180000)
        });
        const createJson = await create.json();
        if (!createJson.result || !createJson.result.job_id) {
            throw new Error((createJson.message && createJson.message.en) || 'Gagal membuat job');
        }
        const jobId = createJson.result.job_id;
        for (let attempt = 0; attempt < 60; attempt++) {
            const response = await fetch(`${baseUrl}/get-job/${jobId}`, {
                headers: headers(),
                signal: AbortSignal.timeout(60000)
            });
            const json = await response.json();
            if (json.result && json.result.status === 1) {
                return {
                    creator,
                    status: true,
                    result: {
                        jobId,
                        prompt,
                        ratio,
                        inputUrl: json.result.input_url,
                        outputUrl: json.result.output_url,
                        creditsCost: json.result.credits_cost,
                        remainingFreeTimes: json.result.remaining_free_times,
                        refreshSeconds: json.result.refresh_seconds
                    }
                };
            }
            const message = (json.message && json.message.en) || '';
            const stillProcessing = (json.result && json.result.status === 0) || /processing/i.test(message);
            if (!stillProcessing && json.code && json.code !== 100000 && json.code !== 300000) {
                throw new Error(message || 'Task processing failed');
            }
            await sleep(5000);
        }
        throw new Error('Timeout menunggu hasil');
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== Nano Banana Editor ===');
    const filePath = await ask(rl, 'Path foto: ');
    const prompt = await ask(rl, 'Prompt: ');
    console.log(JSON.stringify(await edit(filePath.trim(), prompt.trim()), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    edit
};

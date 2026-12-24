/*
 * Judul: ClothesChange AI
 * Base URL: https://clotheschange.ai/
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: List AI model dan ratio ClothesChange, upload foto, dan generate ubah pakaian via Clothing Description.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";
const baseUrl = 'https://clotheschange.ai/v6.0/api/creation';
const headers = { 'User-Agent': 'Mozilla/5.0', Referer: 'https://clotheschange.ai/' };

async function models() {
    try {
        const response = await fetch(`${baseUrl}/image/models`, { headers, signal: AbortSignal.timeout(120000) });
        const json = await response.json();
        if (json.code !== 0) throw new Error(json.message || 'Gagal mengambil model');
        return {
            creator,
            status: true,
            result: json.data.map((model) => ({
                code: model.code,
                name: model.name,
                credits: model.default_credits,
                aspectRatios: model.capabilities.image_to_image
                    ? model.capabilities.image_to_image.aspect_ratios
                    : model.capabilities.text_to_image.aspect_ratios,
                outputCounts: model.capabilities.image_to_image
                    ? model.capabilities.image_to_image.output_counts
                    : [],
                maxInputImages: model.capabilities.image_to_image
                    ? model.capabilities.image_to_image.max_input_images
                    : 0
            }))
        };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

async function uploadImage(filePath) {
    const suffix = path.extname(filePath).slice(1).toLowerCase() || 'jpg';
    const response = await fetch(`${baseUrl}/file/upload/request?count=1&file_suffix=${suffix}`, {
        headers,
        signal: AbortSignal.timeout(120000)
    });
    const json = await response.json();
    if (json.code !== 0 || !json.data.length) throw new Error(json.message || 'Gagal meminta URL upload');
    const signedUrl = json.data[0];
    const uploadResponse = await fetch(signedUrl, {
        method: 'PUT',
        body: fs.readFileSync(filePath),
        headers: { 'Content-Type': suffix === 'png' ? 'image/png' : 'image/jpeg' },
        signal: AbortSignal.timeout(120000)
    });
    if (!uploadResponse.ok) throw new Error(`Upload gagal dengan HTTP ${uploadResponse.status}`);
    return signedUrl.split('?')[0];
}

async function generate(filePath, prompt, modelCode = 'clothes_change_ai', aspectRatio = 'auto') {
    try {
        if (!filePath || !fs.existsSync(filePath)) throw new Error('Foto tidak ditemukan');
        if (!prompt) throw new Error('Clothing Description wajib diisi');
        const imageUrl = await uploadImage(filePath);
        const response = await fetch(`${baseUrl}/request`, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                app_code: 'clothes_changer',
                model_code: modelCode,
                prompt,
                input_image_urls: [imageUrl],
                aspect_ratio: aspectRatio,
                output_count: 1,
                token_type: 'free'
            }),
            signal: AbortSignal.timeout(60000)
        });
        const json = await response.json();
        if (json.code !== 0) throw new Error(json.message || 'Generate gagal');
        return { creator, status: true, result: json.data };
    } catch (error) {
        return { creator, status: false, message: error.message };
    }
}

function ask(rl, question) {
    return new Promise((resolvePromise) => rl.question(question, resolvePromise));
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('\n=== ClothesChange AI ===');
    console.log('1. List Model');
    console.log('2. Generate (Clothing Description)');
    const choice = await ask(rl, 'Pilih menu: ');
    if (choice.trim() === '1') {
        console.log(JSON.stringify(await models(), null, 2));
    } else {
        const filePath = await ask(rl, 'Path foto: ');
        const prompt = await ask(rl, 'Clothing Description: ');
        console.log(JSON.stringify(await generate(filePath.trim(), prompt.trim()), null, 2));
    }
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    models,
    generate
};

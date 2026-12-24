/*
 * Judul: Scanly NSFW Scanner
 * Base URL: https://scanly.co/nsfw-scanner
 * Author: XvnSynC - t.me/luyatiem
 * Deskripsi: Scan gambar dengan model NSFWJS dari Scanly: skor Neutral, Drawing, Sexy, Hentai, Porn, dan verdict Safe/Suggestive/Explicit.
 * Channel Telegram: https://t.me/aboutvin7x
 * Channel WhatsApp: https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const creator = "XvnSynC - t.me/luyatiem";

// Dependency: npm install @tensorflow/tfjs nsfwjs jpeg-js pngjs
async function scan(filePath) {
    try {
        if (!filePath || !fs.existsSync(filePath)) throw new Error('Gambar tidak ditemukan');
        const tf = require('@tensorflow/tfjs');
        const nsfw = require('nsfwjs');
        const extension = path.extname(filePath).slice(1).toLowerCase();
        let image;
        if (extension === 'png') {
            const { PNG } = require('pngjs');
            image = PNG.sync.read(fs.readFileSync(filePath));
        } else {
            const jpeg = require('jpeg-js');
            image = jpeg.decode(fs.readFileSync(filePath), { useTArray: true });
        }
        const model = await nsfw.load('https://scanly.co/assets/models/nsfwjs/');
        const tensor = tf.tensor3d(image.data, [image.height, image.width, 4])
            .slice([0, 0, 0], [image.height, image.width, 3]);
        const predictions = await model.classify(tensor, 5);
        const scores = {};
        for (const prediction of predictions) {
            scores[prediction.className.toLowerCase()] = prediction.probability;
        }
        const explicit = (scores.porn || 0) + (scores.hentai || 0);
        const verdict = explicit > 0.3 ? 'Explicit' : (scores.sexy || 0) > 0.3 ? 'Suggestive' : 'Safe';
        const percent = (value) => `${(value * 100).toFixed(1)}%`;
        const dominant = predictions[0];
        const riskScore = Math.round(explicit * 100);
        return {
            creator,
            status: true,
            result: {
                fileName: path.basename(filePath),
                fileSize: fs.statSync(filePath).size,
                width: image.width,
                height: image.height,
                verdict,
                description: verdict === 'Explicit'
                    ? 'This image likely contains explicit content.'
                    : verdict === 'Suggestive'
                        ? 'This image may contain suggestive content.'
                        : 'No explicit or suggestive content detected.',
                isSafe: verdict === 'Safe',
                riskScore,
                dominantClass: dominant.className,
                dominantProbability: dominant.probability,
                percentages: {
                    neutral: percent(scores.neutral || 0),
                    drawing: percent(scores.drawing || 0),
                    sexy: percent(scores.sexy || 0),
                    hentai: percent(scores.hentai || 0),
                    porn: percent(scores.porn || 0)
                },
                scores: {
                    neutral: scores.neutral || 0,
                    drawing: scores.drawing || 0,
                    sexy: scores.sexy || 0,
                    hentai: scores.hentai || 0,
                    porn: scores.porn || 0
                },
                predictions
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
    console.log('\n=== Scanly NSFW Scanner ===');
    const filePath = await ask(rl, 'Path gambar: ');
    console.log(JSON.stringify(await scan(filePath.trim()), null, 2));
    rl.close();
}

if (require.main === module) {
    main();
}

module.exports = {
    scan
};

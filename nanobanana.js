/*
 * Judul : Nano Banana Editor
 * Base URL : https://unwatermark.ai/nano-banana-editor/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Scraper Nano Banana Editor dari Unwatermark AI untuk mengedit gambar menggunakan prompt teks. Mendukung input gambar dari local path, Buffer, atau URL, model Nano Banana dan Nano Banana Pro, serta aspect ratio default match_input_image, 1:1, 3:2, 2:3, 9:16, 16:9, 3:4, dan 4:3.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const creator = "XvnSynC - t.me/luyatiem";
const API_BASE_URL = "https://api.unwatermark.ai/api";
const PRODUCT_CODE = "067003";
const MODELS = {
    nano_banana: {
        createJob: "/web/v1/photo-editor-nano-banana/create-job",
        getJob: "/web/v1/photo-editor-nano-banana/get-job"
    },
    nano_banana_pro: {
        createJob: "/web/v1/photo-editor-nano-banana-pro/create-job",
        getJob: "/web/v1/photo-editor-nano-banana-pro/get-job"
    }
};
const ASPECT_RATIOS = [
    "match_input_image",
    "1:1",
    "3:2",
    "2:3",
    "9:16",
    "16:9",
    "3:4",
    "4:3"
];

function sleep(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function detectMimeType(buffer, filename = "") {
    if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
        return "image/jpeg";
    }

    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "image/png";
    }

    if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
        return "image/webp";
    }

    const extension = path.extname(filename).toLowerCase();

    if (extension === ".jpg" || extension === ".jpeg") {
        return "image/jpeg";
    }

    if (extension === ".png") {
        return "image/png";
    }

    if (extension === ".webp") {
        return "image/webp";
    }

    throw new Error("Image must be JPG, PNG, or WEBP");
}

async function loadImage(input, timeout) {
    if (Buffer.isBuffer(input)) {
        return {
            buffer: input,
            filename: "image.jpg",
            mimeType: detectMimeType(input)
        };
    }

    if (typeof input !== "string" || !input.trim()) {
        throw new Error("Image input is required");
    }

    const value = input.trim();

    if (/^https?:\/\//i.test(value)) {
        const response = await fetch(value, {
            signal: AbortSignal.timeout(timeout)
        });

        if (!response.ok) {
            throw new Error(`Failed to download input image with HTTP ${response.status}`);
        }

        const buffer = Buffer.from(await response.arrayBuffer());
        const sourceFilename = path.basename(new URL(value).pathname) || "image.jpg";
        const mimeType = detectMimeType(buffer, sourceFilename);

        return {
            buffer,
            filename: mimeType === "image/png" ? "image.png" : mimeType === "image/webp" ? "image.webp" : "image.jpg",
            mimeType
        };
    }

    const buffer = await fs.promises.readFile(value);
    const sourceFilename = path.basename(value);
    const mimeType = detectMimeType(buffer, sourceFilename);

    return {
        buffer,
        filename: mimeType === "image/png" ? "image.png" : mimeType === "image/webp" ? "image.webp" : "image.jpg",
        mimeType
    };
}

function createProductSerial() {
    const seed = [
        "unwatermark.ai",
        process.platform,
        process.arch,
        process.version
    ].join("|");

    return crypto.createHash("sha256").update(seed).digest("hex").slice(0, 32);
}

function getErrorMessage(data, fallback) {
    if (!data) {
        return fallback;
    }

    if (typeof data.message === "string") {
        return data.message;
    }

    return data.message?.en || data.message?.zh || data.msg || fallback;
}

async function requestJson(url, options, timeout) {
    let response;

    try {
        response = await fetch(url, {
            ...options,
            signal: AbortSignal.timeout(timeout)
        });
    } catch (error) {
        if (error.name === "TimeoutError" || options.method !== "GET") {
            throw error;
        }

        await sleep(1000);
        response = await fetch(url, {
            ...options,
            signal: AbortSignal.timeout(timeout)
        });
    }
    const text = await response.text();
    let data;

    try {
        data = JSON.parse(text);
    } catch (error) {
        throw new Error(`Unwatermark API returned HTTP ${response.status} with a non-JSON response`);
    }

    if (!response.ok && !data.code) {
        throw new Error(getErrorMessage(data, `Unwatermark API returned HTTP ${response.status}`));
    }

    return data;
}

function createApiError(data, fallback) {
    const error = new Error(getErrorMessage(data, fallback));
    error.code = data?.code;
    return error;
}

async function runNanoBanana(input, prompt, options = {}) {
    try {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new Error("Options must be an object");
        }

        if (typeof prompt !== "string" || !prompt.trim()) {
            throw new Error("Prompt is required");
        }

        const model = options.model || "nano_banana";
        const aspectRatio = options.aspectRatio || options.ratio || "match_input_image";
        const timeout = options.timeout === undefined ? 180000 : Number(options.timeout);
        const pollInterval = options.pollInterval === undefined ? 2000 : Number(options.pollInterval);

        if (!MODELS[model]) {
            throw new Error("Model must be nano_banana or nano_banana_pro");
        }

        if (!ASPECT_RATIOS.includes(aspectRatio)) {
            throw new Error(`Aspect ratio must be one of: ${ASPECT_RATIOS.join(", ")}`);
        }

        if (!Number.isInteger(timeout) || timeout < 10000 || timeout > 600000) {
            throw new Error("Timeout must be between 10000 and 600000 milliseconds");
        }

        if (!Number.isInteger(pollInterval) || pollInterval < 1000 || pollInterval > 10000) {
            throw new Error("Poll interval must be between 1000 and 10000 milliseconds");
        }

        const image = await loadImage(input, Math.min(timeout, 60000));

        if (!image.buffer.length) {
            throw new Error("Input image is empty");
        }

        if (image.buffer.length > 20 * 1024 * 1024) {
            throw new Error("Input image must not exceed 20 MB");
        }

        const token = options.token || process.env.UNWATERMARK_TOKEN || "";
        const productSerial = options.productSerial || process.env.UNWATERMARK_PRODUCT_SERIAL || createProductSerial();
        const headers = {
            "Accept": "application/json",
            "Origin": "https://unwatermark.ai",
            "Referer": "https://unwatermark.ai/nano-banana-editor/",
            "Product-Code": PRODUCT_CODE,
            "Product-Serial": productSerial,
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
        };

        if (token) {
            headers.Authorization = token;
        }

        const form = new FormData();
        form.append("target_images", new Blob([image.buffer], { type: image.mimeType }), image.filename);
        form.append("prompt", prompt.trim());
        form.append("ratio", aspectRatio);

        const created = await requestJson(`${API_BASE_URL}${MODELS[model].createJob}`, {
            method: "POST",
            headers,
            body: form
        }, Math.min(timeout, 60000));

        if (created.code !== 300000 || !created.result?.job_id) {
            throw createApiError(created, "Failed to create Nano Banana job");
        }

        const jobId = created.result.job_id;
        const startedAt = Date.now();

        while (Date.now() - startedAt < timeout) {
            const job = await requestJson(`${API_BASE_URL}${MODELS[model].getJob}/${encodeURIComponent(jobId)}`, {
                method: "GET",
                headers
            }, Math.min(timeout, 60000));

            if (job.code === 100000 && job.result) {
                const outputUrls = Array.isArray(job.result.output_url)
                    ? job.result.output_url
                    : [job.result.output_url].filter(Boolean);

                if (!outputUrls.length) {
                    throw new Error("Nano Banana job completed without an output image");
                }

                return {
                    creator,
                    status: true,
                    result: {
                        model,
                        prompt: prompt.trim(),
                        aspectRatio,
                        jobId,
                        outputUrl: outputUrls[0],
                        outputUrls,
                        remainingFreeTimes: job.result.remaining_free_times ?? created.result.remaining_free_times ?? null,
                        refreshSeconds: job.result.refresh_seconds ?? created.result.refresh_seconds ?? null
                    }
                };
            }

            if (job.code !== 300006) {
                throw createApiError(job, "Nano Banana job failed");
            }

            await sleep(pollInterval);
        }

        throw new Error("Nano Banana job timed out");
    } catch (error) {
        return {
            creator,
            status: false,
            code: Number.isInteger(error.code) && error.code > 1000 ? error.code : null,
            message: error.name === "TimeoutError" ? "Request timed out" : error.message
        };
    }
}

async function nanoBanana(input, prompt, options = {}) {
    const result = await runNanoBanana(input, prompt, options);
    const transientCodes = [300008, 500000];

    if (result.status || !transientCodes.includes(result.code)) {
        return result;
    }

    await sleep(3000);
    return runNanoBanana(input, prompt, options);
}

async function editImage(input, prompt, options = {}) {
    return nanoBanana(input, prompt, options);
}

module.exports = {
    nanoBanana,
    editImage
};

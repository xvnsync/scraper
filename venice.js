/*
 * Judul : Venice AI Chat
 * Base URL : https://venice.ai/
 * Author : XvnSynC - t.me/luyatiem
 * Deskripsi : Integrasi Venice AI menggunakan API resmi Venice untuk mengirim prompt chat, menggunakan system prompt dan riwayat percakapan, memilih model, mengatur temperature dan max tokens, mengaktifkan web search, serta mengambil daftar model yang tersedia. Membutuhkan VENICE_API_KEY melalui environment variable.
 * Channel Telegram : https://t.me/aboutvin7x
 * Channel WhatsApp : https://whatsapp.com/channel/0029VbEGQYwFMqrOXqPPdz3W
 */

'use strict';

const creator = "XvnSynC - t.me/luyatiem";

async function veniceChat(prompt, options = {}) {
    try {
        const apiKey = options.apiKey || process.env.VENICE_API_KEY;
        const model = options.model || process.env.VENICE_MODEL || "default";

        if (!prompt || (typeof prompt === "string" && !prompt.trim())) {
            return {
                creator,
                status: false,
                message: "Prompt is required"
            };
        }

        if (!apiKey) {
            return {
                creator,
                status: false,
                message: "VENICE_API_KEY is required"
            };
        }

        const messages = [];

        if (options.system) {
            messages.push({
                role: "system",
                content: String(options.system)
            });
        }

        if (Array.isArray(options.history)) {
            messages.push(...options.history);
        }

        if (Array.isArray(prompt)) {
            messages.push(...prompt);
        } else {
            messages.push({
                role: "user",
                content: String(prompt)
            });
        }

        const veniceParameters = {
            include_venice_system_prompt: options.includeVeniceSystemPrompt ?? true,
            enable_web_search: options.enableWebSearch || "off",
            strip_thinking_response: options.stripThinkingResponse ?? true
        };

        if (options.characterSlug) {
            veniceParameters.character_slug = options.characterSlug;
        }

        const body = {
            model,
            messages,
            temperature: options.temperature ?? 0.7,
            venice_parameters: veniceParameters
        };

        if (options.maxTokens) {
            body.max_completion_tokens = options.maxTokens;
        }

        const response = await fetch("https://api.venice.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(options.timeoutMs || 60000)
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            return {
                creator,
                status: false,
                message: data?.error?.message || data?.message || `Request failed with status ${response.status}`,
                result: data
            };
        }

        return {
            creator,
            status: true,
            result: {
                model: data.model || model,
                response: data.choices?.[0]?.message?.content || "",
                usage: data.usage || null,
                cost: data.cost || null
            }
        };
    } catch (error) {
        return {
            creator,
            status: false,
            message: error.name === "TimeoutError" ? "Request timed out" : error.message
        };
    }
}

async function veniceModels(options = {}) {
    try {
        const apiKey = options.apiKey || process.env.VENICE_API_KEY;
        const type = options.type || "text";
        const headers = apiKey ? { "Authorization": `Bearer ${apiKey}` } : {};

        const response = await fetch(`https://api.venice.ai/api/v1/models?type=${encodeURIComponent(type)}`, {
            headers,
            signal: AbortSignal.timeout(options.timeoutMs || 30000)
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            return {
                creator,
                status: false,
                message: data?.error?.message || data?.message || `Request failed with status ${response.status}`,
                result: data
            };
        }

        return {
            creator,
            status: true,
            result: (data.data || []).map((item) => ({
                id: item.id,
                name: item.model_spec?.name || item.id,
                type: item.type || type
            }))
        };
    } catch (error) {
        return {
            creator,
            status: false,
            message: error.name === "TimeoutError" ? "Request timed out" : error.message
        };
    }
}

module.exports = {
    veniceChat,
    veniceModels
};

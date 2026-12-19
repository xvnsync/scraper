'use strict';

const creator = "XvnSynC - t.me/luyatiem";
const BASE_URL = "https://templateviral.web.id";
const API_URL = `${BASE_URL}/api/templates`;
const DEFAULT_LIMIT = 10;
const API_PAGE_LIMIT = 60;
const MAX_LIMIT = 500;

function success(result) {
    return {
        creator,
        status: true,
        result
    };
}

function failure(error) {
    return {
        creator,
        status: false,
        message: error instanceof Error ? error.message : String(error)
    };
}

function normalizeLimit(limit) {
    if (limit === undefined || limit === null || limit === "") {
        return DEFAULT_LIMIT;
    }

    const value = Math.floor(Number(limit));

    if (!Number.isFinite(value) || value < 1) {
        throw new TypeError("Limit must be a positive number");
    }

    if (value > MAX_LIMIT) {
        throw new RangeError(`Limit must not exceed ${MAX_LIMIT}`);
    }

    return value;
}

function normalizeOptions(limitOrOptions) {
    if (limitOrOptions && typeof limitOrOptions === "object" && !Array.isArray(limitOrOptions)) {
        return {
            ...limitOrOptions,
            limit: normalizeLimit(limitOrOptions.limit)
        };
    }

    return {
        limit: normalizeLimit(limitOrOptions)
    };
}

function sleep(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function fetchTemplates(params, options = {}) {
    const url = new URL(API_URL);

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            url.searchParams.set(key, String(value));
        }
    });

    let lastError;

    for (let attempt = 0; attempt <= 2; attempt++) {
        try {
            const response = await fetch(url, {
                headers: {
                    "Accept": "application/json",
                    "User-Agent": "XvnSynC-TemplateViral-Scraper/1.0"
                },
                signal: AbortSignal.timeout(options.timeout || 15000)
            });

            if (response.status === 429) {
                throw new Error("Request failed with HTTP 429 (rate limited)");
            }

            if (!response.ok) {
                const error = new Error(`Request failed with HTTP ${response.status}`);
                error.status = response.status;
                throw error;
            }

            const contentType = response.headers.get("content-type") || "";

            if (!contentType.includes("application/json")) {
                throw new Error(`Expected a JSON response, received ${contentType || "unknown content type"}`);
            }

            const data = await response.json();

            if (!data || !Array.isArray(data.items)) {
                throw new Error("Unexpected API response: items array is missing");
            }

            return data;
        } catch (error) {
            lastError = error;

            const isRateLimited = error.status === 429 || error.message.includes("HTTP 429");
            const isPermanentClientError = error.status >= 400 && error.status < 500;
            const isTimeout = error.name === "TimeoutError" || error.name === "AbortError";

            if (isRateLimited || isPermanentClientError || attempt === 2) {
                break;
            }

            if (!isTimeout && !(error.status >= 500) && error.name !== "TypeError") {
                break;
            }

            await sleep(500 * (attempt + 1));
        }
    }

    if (lastError && (lastError.name === "TimeoutError" || lastError.name === "AbortError")) {
        throw new Error("Request timed out");
    }

    throw lastError;
}

function mapTemplate(item) {
    const id = item.id === undefined || item.id === null ? null : String(item.id);
    const packageId = item.package_id ? String(item.package_id) : null;

    let preview = null;

    if (typeof item.preview === "string" && item.preview) {
        preview = new URL(item.preview, BASE_URL).href;
    } else if (item.preview === true && id) {
        preview = `${BASE_URL}/api/t/${encodeURIComponent(id)}/preview.mp4`;
    }

    return {
        id,
        title: item.title || null,
        app: item.app || null,
        tier: item.tier || null,
        ai: typeof item.ai === "boolean" ? item.ai : null,
        ratio: item.ratio || null,
        width: item.width ?? null,
        height: item.height ?? null,
        duration: item.duration_s ?? null,
        slots: item.slots ?? null,
        thumbnail: id ? `${BASE_URL}/api/t/${encodeURIComponent(id)}/cover.webp?w=sm` : null,
        preview,
        previewAv1: typeof item.preview_av1 === "boolean" ? item.preview_av1 : null,
        previewVersion: item.preview_v ?? null,
        packageId,
        projects: Array.isArray(item.projects)
            ? item.projects.map((project) => ({
                id: project.id === undefined || project.id === null ? null : String(project.id),
                title: project.title || null,
                ratio: project.ratio || null,
                url: project.id ? `${BASE_URL}/t/${encodeURIComponent(project.id)}` : null
            }))
            : [],
        match: item.match || null,
        url: packageId
            ? `${BASE_URL}/p/${encodeURIComponent(packageId)}`
            : id
                ? `${BASE_URL}/t/${encodeURIComponent(id)}`
                : null
    };
}

async function home(limitOrOptions = DEFAULT_LIMIT) {
    try {
        const options = normalizeOptions(limitOrOptions);
        const limit = options.limit;
        const initialOffset = Math.max(0, Math.floor(Number(options.offset) || 0));
        const items = [];
        let offset = initialOffset;
        let nextOffset = null;

        while (items.length < limit) {
            const pageLimit = Math.min(API_PAGE_LIMIT, limit - items.length);
            const data = await fetchTemplates({
                limit: pageLimit,
                offset,
                app: options.app
            }, options);

            items.push(...data.items.map(mapTemplate));

            if (data.next === null || data.next === undefined || data.items.length === 0) {
                nextOffset = null;
                break;
            }

            nextOffset = Number(data.next);

            if (!Number.isFinite(nextOffset) || nextOffset <= offset) {
                nextOffset = null;
                break;
            }

            offset = nextOffset;
        }

        return success({
            type: "home",
            limit,
            count: items.length,
            offset: initialOffset,
            nextOffset,
            hasMore: nextOffset !== null,
            items: items.slice(0, limit)
        });
    } catch (error) {
        return failure(error);
    }
}

async function search(query, limitOrOptions = DEFAULT_LIMIT) {
    try {
        if (typeof query !== "string" || !query.trim()) {
            throw new TypeError("Search query is required");
        }

        const options = normalizeOptions(limitOrOptions);
        const limit = options.limit;
        const requestLimit = Math.min(limit, API_PAGE_LIMIT);
        const data = await fetchTemplates({
            q: query.trim(),
            limit: requestLimit,
            app: options.app
        }, options);
        const items = data.items.map(mapTemplate).slice(0, limit);

        return success({
            type: "search",
            query: query.trim(),
            limit,
            count: items.length,
            maxSearchLimit: API_PAGE_LIMIT,
            note: limit > API_PAGE_LIMIT
                ? "Search API returns a maximum of 60 items and does not support offset pagination"
                : null,
            items
        });
    } catch (error) {
        return failure(error);
    }
}

module.exports = home;
module.exports.home = home;
module.exports.search = search;

// Example:
// const templateViral = require("./templateviral");
//
// (async () => {
//     const homeResult = await templateViral.home();
//     console.log(JSON.stringify(homeResult, null, 4));
//
//     const home25Result = await templateViral.home(25);
//     console.log(JSON.stringify(home25Result, null, 4));
//
//     const searchResult = await templateViral.search("prst");
//     console.log(JSON.stringify(searchResult, null, 4));
//
//     const search25Result = await templateViral.search("prst", 25);
//     console.log(JSON.stringify(search25Result, null, 4));
// })();

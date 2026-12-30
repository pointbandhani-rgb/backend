// Backend / Express API | PROJECT COMMENT: Is file mein external service, mailer, AI, ya reusable backend service rakha gaya hai. | Location: backend/services/serpApi.js
// SerpApi helper: ek hi jagah se saare Google engines call hote hain.
// Key sirf backend/.env me rehti hai (SERPAPI_KEY), frontend ko kabhi nahi milti.

const BASE_URL = "https://serpapi.com/search.json";
const cache = new Map();
const MAX_CACHE = 500;

class SerpError extends Error {
    constructor(message, status, configured) {
        super(message);
        this.status = status;
        this.configured = configured;
    }
}

function isConfigured() {
    return Boolean(process.env.SERPAPI_KEY);
}

// engine: SerpApi engine name, params: query params, ttlSeconds: cache time (credits bachane ke liye)
async function serp(engine, params, ttlSeconds) {

    if (!isConfigured()) {
        throw new SerpError("SerpApi is not configured. Add SERPAPI_KEY to backend/.env.", 503, false);
    }

    const clean = { engine };
    Object.keys(params || {}).forEach(key => {
        const value = params[key];
        if (value !== undefined && value !== null && value !== "") {
            clean[key] = value;
        }
    });

    const cacheKey = JSON.stringify(clean);
    const hit = cache.get(cacheKey);

    if (hit && hit.expires > Date.now()) {
        return hit.data;
    }

    const query = new URLSearchParams({ ...clean, api_key: process.env.SERPAPI_KEY });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);

    let response;
    let data = null;

    try {
        response = await fetch(BASE_URL + "?" + query.toString(), { signal: controller.signal });
        try {
            data = await response.json();
        }

        catch (parseError) {
            data = null;
        }
    }

    catch (networkError) {
        throw new SerpError("Could not reach SerpApi right now. Please try again.", 502, true);
    } finally {
        clearTimeout(timer);
    }

    if (!response.ok || !data) {
        if (response.status === 401 || response.status === 403) {
            throw new SerpError("SerpApi key is invalid or not allowed. Check SERPAPI_KEY in backend/.env.", 502, true);
        }
        if (response.status === 429) {
            throw new SerpError("SerpApi monthly search limit or rate limit reached.", 429, true);
        }
        throw new SerpError((data && data.error) || "SerpApi request failed.", 502, true);
    }

    if (data.error) {
        // "no results" error nahi hai, bas khaali result hai
        if (/hasn't returned any results|no results|did not return any results/i.test(String(data.error))) {
            data = { empty: true };
        } else {
            throw new SerpError(String(data.error).slice(0, 200), 502, true);
        }
    }

    if (ttlSeconds) {
        if (cache.size >= MAX_CACHE) {
            cache.delete(cache.keys().next().value);
        }
        cache.set(cacheKey, { data, expires: Date.now() + ttlSeconds * 1000 });
    }

    return data;
}

module.exports = { serp, SerpError, isConfigured };

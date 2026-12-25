
const DEFAULT_TTL = 2 * 60 * 1000; // 2 minutes

const cache = new Map();
const pendingRequests = new Map();

let cacheVersion = 0;

function cloneResponse(response) {
    // Prevent one module from accidentally modifying cached data.
    return JSON.parse(JSON.stringify(response));
}

export async function cachedApiRequest(
    key,
    requestFn,
    ttl = DEFAULT_TTL
) {
    const now = Date.now();

    // 1. Return valid cached data.
    const cached = cache.get(key);

    if (cached && cached.expiresAt > now) {
        console.log("[API Cache] HIT");
        return cloneResponse(cached.data);
    }

    // Remove expired entry.
    if (cached) {
        cache.delete(key);
    }

    // 2. Reuse an identical request already in progress.
    if (pendingRequests.has(key)) {
        console.log("[API Cache] IN FLIGHT");

        const response = await pendingRequests.get(key);
        return cloneResponse(response);
    }

    console.log("[API Cache] MISS");

    const requestVersion = cacheVersion;

    const requestPromise = (async () => {
        const response = await requestFn();

        // Cache only successful API responses.
        // Do not store backend errors or HTTP failures.
        if (
            response?.success === true &&
            requestVersion === cacheVersion
        ) {
            cache.set(key, {
                data: cloneResponse(response),
                expiresAt: Date.now() + ttl
            });
        }

        return response;
    })();

    pendingRequests.set(key, requestPromise);

    try {
        const response = await requestPromise;
        return cloneResponse(response);
    } finally {
        // Don't accidentally remove a newer request.
        if (pendingRequests.get(key) === requestPromise) {
            pendingRequests.delete(key);
        }
    }
}

// Invalidate all cached API responses.
export function invalidateApiCache() {
    cacheVersion++;

    cache.clear();
    pendingRequests.clear();

    console.log("[API Cache] INVALIDATED");
}

// Optional: clear cache when required.
export function clearApiCache() {
    invalidateApiCache();
}

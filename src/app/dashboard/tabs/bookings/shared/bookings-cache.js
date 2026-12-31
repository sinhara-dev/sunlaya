
const CACHE_TTL = 2 * 60 * 1000;

const dateCache = new Map();
const pendingRequests = new Map();

function validateDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error("Invalid booking date.");
    }
}

export async function getCachedBookingsForDate(date, fetcher) {
    validateDate(date);

    const cached = dateCache.get(date);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.data;
    }

    if (pendingRequests.has(date)) {
        return pendingRequests.get(date);
    }

    const request = (async () => {
        try {
            const data = await fetcher(date);

            dateCache.set(date, {
                data,
                timestamp: Date.now()
            });

            return data;
        } finally {
            pendingRequests.delete(date);
        }
    })();

    pendingRequests.set(date, request);

    return request;
}

export function invalidateBookingsCache(date) {
    validateDate(date);
    dateCache.delete(date);
}

export function invalidateBookingsCacheForDates(dates = []) {
    for (const date of new Set(dates)) {
        invalidateBookingsCache(date);
    }
}

export function clearBookingsCache() {
    dateCache.clear();
}

export function getBookingsCacheTimestamp(date) {
    return dateCache.get(date)?.timestamp ?? null;
}

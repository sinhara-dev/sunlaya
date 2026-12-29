
import { fetchBookedSessionsForDate } from "./booking-repository.js";

const bookedSessionsCache = new Map();

function validateDate(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error("Invalid booking date.");
    }

    const parsedDate = new Date(`${date}T00:00:00Z`);

    if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date
    ) {
        throw new Error("Invalid booking date.");
    }
}

export async function getBookedSessionsForDate(date) {
    validateDate(date);

    if (bookedSessionsCache.has(date)) {
        return bookedSessionsCache.get(date).map(session => ({ ...session }));
    }

    const sessions = await fetchBookedSessionsForDate(date);

    bookedSessionsCache.set(date, sessions);

    return sessions.map(session => ({ ...session }));
}

export function invalidateBookedSessionsForDate(date) {
    validateDate(date);
    bookedSessionsCache.delete(date);
}

export function clearBookedSessionsCache() {
    bookedSessionsCache.clear();
}

import {
    fetchBookingsForDate
} from "./booking-repository.js";

const bookingsCache = new Map();

const ACTIVE_BOOKING_STATUSES = new Set([
    "CONFIRMED"
]);

function validateDate(date) {
    if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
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

function sortBookings(bookings) {
    return [...bookings].sort((a, b) => {
        return a.startTime.localeCompare(b.startTime);
    });
}

export function isActiveBooking(booking) {
    return ACTIVE_BOOKING_STATUSES.has(booking.status);
}

export async function getBookingsForDate(date) {
    validateDate(date);

    if (bookingsCache.has(date)) {
        return bookingsCache.get(date).map(booking => ({
            ...booking
        }));
    }

    const bookings = await fetchBookingsForDate(date);

    const sortedBookings = sortBookings(bookings);

    bookingsCache.set(date, sortedBookings);

    return sortedBookings.map(booking => ({
        ...booking
    }));
}

export function invalidateBookingsForDate(date) {
    validateDate(date);

    bookingsCache.delete(date);
}

export function clearBookingsCache() {
    bookingsCache.clear();
}

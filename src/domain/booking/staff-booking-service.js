
import {
    getWeeklyTimetable
} from "../timetable/timetable-service.js";

import {
    getUpcomingOverrides
} from "../override/override-service.js";

import {
    getAvailableTrainers
} from "../trainer/trainer-service.js";

import {
    fetchStaffBookingsForDate,
    fetchStaffBooking,
    createStaffBookingRecord,
    cancelStaffBookingRecord,
    rescheduleStaffBookingRecord
} from "./staff-booking-repository.js";

const CACHE_TTL = 2 * 60 * 1000;

const WEEKDAYS = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday"
];

const dateCache = new Map();

function validateDate(date) {
    if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
        throw new Error("Invalid booking date.");
    }

    const [year, month, day] = date.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));

    if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
    ) {
        throw new Error("Invalid booking date.");
    }
}

function getWeekday(date) {
    const [year, month, day] = date.split("-").map(Number);

    return WEEKDAYS[
        new Date(year, month - 1, day).getDay()
    ];
}

function getSessionsForDate(date, weeklyTimetable, overrides) {
    const override = overrides.find(item => item.date === date);

    if (override) {
        if (override.type === "CLOSED") {
            return [];
        }

        if (
            override.type === "CUSTOM" ||
            override.type === "REOPENED"
        ) {
            return override.sessions ?? [];
        }

        throw new Error(
            `Unsupported override type for ${date}: ${override.type}`
        );
    }

    return weeklyTimetable[getWeekday(date)] ?? [];
}

function getTrainerMap(trainers) {
    return new Map(
        trainers.map(trainer => [
            trainer.id ?? trainer.trainerId,
            trainer.name
        ])
    );
}

function isActiveBooking(booking) {
    return (booking.status ?? "CONFIRMED") === "CONFIRMED";
}

function isActiveOccupancy(occupancy) {
    return (occupancy.status ?? "CONFIRMED") !== "CANCELLED";
}

function enrichSession(session, trainerMap, bookedSessions) {
    const isBooked = bookedSessions.some(occupancy => {
        return (
            isActiveOccupancy(occupancy) &&
            (
                occupancy.sessionId === session.id ||
                (
                    occupancy.trainerId === session.trainerId &&
                    occupancy.startTime === session.startTime &&
                    occupancy.endTime === session.endTime
                )
            )
        );
    });

    return {
        ...session,
        trainerName: trainerMap.get(session.trainerId) ?? "Unknown trainer",
        isBooked
    };
}

function enrichBooking(booking, trainerMap) {
    return {
        ...booking,
        bookingId: booking.bookingId ?? booking.id,
        status: booking.status ?? "CONFIRMED",
        trainerName: trainerMap.get(booking.trainerId) ?? "Unknown trainer"
    };
}

function getCachedDate(date) {
    const cached = dateCache.get(date);

    if (!cached) {
        return null;
    }

    if (Date.now() - cached.cachedAt >= CACHE_TTL) {
        dateCache.delete(date);
        return null;
    }

    return cached.data;
}

function setCachedDate(date, data) {
    dateCache.set(date, {
        data,
        cachedAt: Date.now()
    });
}

export async function getStaffBookingsForDate(date, {
    forceRefresh = false
} = {}) {
    validateDate(date);

    if (!forceRefresh) {
        const cached = getCachedDate(date);

        if (cached) {
            return cached;
        }
    }

    const [
        weeklyTimetable,
        overrides,
        trainers,
        bookingData
    ] = await Promise.all([
        getWeeklyTimetable(),
        getUpcomingOverrides(),
        getAvailableTrainers(),
        fetchStaffBookingsForDate(date)
    ]);

    const trainerMap = getTrainerMap(trainers);

    const sessions = getSessionsForDate(
        date,
        weeklyTimetable,
        overrides
    ).map(session => enrichSession(
        session,
        trainerMap,
        bookingData.bookedSessions
    ));

    const bookings = bookingData.bookings.map(
        booking => enrichBooking(booking, trainerMap)
    );

    const result = {
        date,
        sessions,
        bookings,
        bookedSessions: bookingData.bookedSessions
    };

    setCachedDate(date, result);

    return result;
}

export async function getStaffBooking(bookingId) {
    return fetchStaffBooking(bookingId);
}

export async function createStaffBooking({
    date,
    session,
    customer
}) {
    const result = await createStaffBookingRecord({
        date,
        session,
        customer
    });

    invalidateStaffBookingsCache(date);

    return result;
}

export async function cancelStaffBooking({
    bookingId
}) {
    const booking = await fetchStaffBooking(bookingId);

    if (!booking) {
        throw new Error("Booking not found.");
    }

    const result = await cancelStaffBookingRecord(bookingId);

    invalidateStaffBookingsCache(booking.date);

    return result;
}

export async function rescheduleStaffBooking({
    bookingId,
    destinationDate,
    destinationSession
}) {
    validateDate(destinationDate);

    const oldBooking = await fetchStaffBooking(bookingId);

    if (!oldBooking) {
        throw new Error("Booking not found.");
    }

    const result = await rescheduleStaffBookingRecord({
        bookingId,
        destinationDate,
        destinationSession
    });

    invalidateStaffBookingsCache(oldBooking.date);
    invalidateStaffBookingsCache(destinationDate);

    return result;
}

export function invalidateStaffBookingsCache(date) {
    if (date) {
        dateCache.delete(date);
        return;
    }

    dateCache.clear();
}

export function clearStaffBookingsCache() {
    dateCache.clear();
}

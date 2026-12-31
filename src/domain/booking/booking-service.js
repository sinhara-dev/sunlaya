
import {
    doc,
    runTransaction,
    serverTimestamp,
    writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../../foundation/firebase/firebase.js";

import {
    fetchBookedSessionsForDate,
    fetchBookedSession
} from "./booking-repository.js";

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

function timeToMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function generateBookingId() {
    return crypto.randomUUID();
}

function generateCancellationSecret() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);

    return Array.from(bytes)
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

function validateBookingInput({ date, session, customer }) {
    validateDate(date);

    if (!session || typeof session.id !== "string" || !session.id) {
        throw new Error("Invalid session selected.");
    }

    if (!session.trainerId || !session.startTime || !session.endTime) {
        throw new Error("Session information is incomplete.");
    }

    if (!Number.isFinite(Number(session.price))) {
        throw new Error("Invalid session price.");
    }

    if (
        !customer ||
        !customer.name ||
        !/^[0-9]{10}$/.test(customer.phone) ||
        !customer.place
    ) {
        throw new Error("Please check your customer details.");
    }
}

export async function createBooking({ date, session, customer }) {
    validateBookingInput({ date, session, customer });

    const bookingId = generateBookingId();
    const cancellationSecret = generateCancellationSecret();

    const bookingRef = doc(db, "bookings", bookingId);

    const occupancyRef = doc(
        db,
        "bookedSessions",
        date,
        "sessions",
        session.id
    );

    const bookingData = {
        date,
        sessionId: session.id,
        sessionName: session.name,
        trainerId: session.trainerId,
        startTime: session.startTime,
        endTime: session.endTime,
        price: Number(session.price),

        customerName: customer.name.trim(),
        customerPhone: customer.phone,
        place: customer.place.trim(),

        status: "CONFIRMED",
        cancellationSecret,
        createdAt: serverTimestamp()
    };

    const occupancyData = {
        bookingId,
        trainerId: session.trainerId,
        startTime: session.startTime,
        endTime: session.endTime,
        status: "CONFIRMED"
    };

    await runTransaction(db, async transaction => {
        const occupancySnapshot = await transaction.get(occupancyRef);

        if (occupancySnapshot.exists()) {
            const existingOccupancy = occupancySnapshot.data();
            const existingStatus =
                existingOccupancy.status ?? "CONFIRMED";

            if (existingStatus !== "CANCELLED") {
                throw new Error(
                    "This session has just been booked. Please select another session."
                );
            }
        }

        transaction.set(bookingRef, bookingData);
        transaction.set(occupancyRef, occupancyData);
    });

    invalidateBookedSessionsForDate(date);

    return {
        bookingId,
        cancellationSecret,
        date,
        sessionId: session.id,
        sessionName: session.name,
        trainerId: session.trainerId,
        startTime: session.startTime,
        endTime: session.endTime,
        price: Number(session.price),
        customer,
        createdAt: new Date().toISOString()
    };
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

export async function validateSessionAvailability(date, session) {
    validateDate(date);

    if (
        !session ||
        !session.trainerId ||
        !session.startTime ||
        !session.endTime
    ) {
        throw new Error("Invalid session information.");
    }

    // Deliberately bypass bookedSessionsCache.
    const bookedSessions = await fetchBookedSessionsForDate(date);

    const selectedStart = timeToMinutes(session.startTime);
    const selectedEnd = timeToMinutes(session.endTime);

    const hasConflict = bookedSessions.some(bookedSession => {
        if (
            (bookedSession.status ?? "CONFIRMED") !== "CONFIRMED" ||
            bookedSession.trainerId !== session.trainerId
        ) {
            return false;
        }

        const bookedStart = timeToMinutes(bookedSession.startTime);
        const bookedEnd = timeToMinutes(bookedSession.endTime);

        return (
            selectedStart < bookedEnd &&
            selectedEnd > bookedStart
        );
    });

    if (hasConflict) {
        throw new Error(
            "This session is no longer available because another overlapping session has just been booked. Please select another session."
        );
    }

    return true;
}

export async function getBookedSession(date, sessionId) {
    validateDate(date);

    if (typeof sessionId !== "string" || !sessionId) {
        throw new Error("Invalid session ID.");
    }

    const session = await fetchBookedSession(date, sessionId);

    return session;
}

export function invalidateBookedSessionsForDate(date) {
    validateDate(date);
    bookedSessionsCache.delete(date);
}

export function clearBookedSessionsCache() {
    bookedSessionsCache.clear();
}

export async function cancelBooking({
    bookingId,
    date,
    sessionId,
    cancellationSecret
}) {
    if (typeof bookingId !== "string" || !bookingId.trim()) {
        throw new Error("Invalid booking reference.");
    }

    validateDate(date);

    if (typeof sessionId !== "string" || !sessionId.trim()) {
        throw new Error("Invalid session reference.");
    }

    if (
        typeof cancellationSecret !== "string" ||
        !/^[a-f0-9]{64}$/.test(cancellationSecret)
    ) {
        throw new Error("Invalid cancellation credentials.");
    }

    const bookingRef = doc(db, "bookings", bookingId);

    const occupancyRef = doc(
        db,
        "bookedSessions",
        date,
        "sessions",
        sessionId
    );

    const batch = writeBatch(db);
    const cancelledAt = serverTimestamp();

    batch.update(bookingRef, {
        status: "CANCELLED",
        cancellationSecret,
        cancelledAt
    });

    batch.update(occupancyRef, {
        status: "CANCELLED",
        cancelledAt
    });

    await batch.commit();

    invalidateBookedSessionsForDate(date);

    return {
        bookingId,
        date,
        sessionId,
        status: "CANCELLED"
    };
}
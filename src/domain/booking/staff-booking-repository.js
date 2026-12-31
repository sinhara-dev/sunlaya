
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    runTransaction,
    serverTimestamp,
    where
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import {
    db
} from "../../foundation/firebase/firebase.js";

function getBookingsCollection() {
    return collection(db, "bookings");
}

function getOccupancyCollection(date) {
    return collection(
        db,
        "bookedSessions",
        date,
        "sessions"
    );
}

function getBookingReference(bookingId) {
    return doc(db, "bookings", bookingId);
}

function getOccupancyReference(date, sessionId) {
    return doc(
        db,
        "bookedSessions",
        date,
        "sessions",
        sessionId
    );
}

function normalizeDocument(snapshot) {
    return {
        ...snapshot.data(),
        id: snapshot.id
    };
}

function isActiveOccupancy(occupancy) {
    return (occupancy.status ?? "CONFIRMED") !== "CANCELLED";
}

function timeToMinutes(value) {
    const [hours, minutes] = String(value).split(":").map(Number);

    return hours * 60 + minutes;
}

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

function validateSession(session) {
    if (
        !session ||
        typeof session.id !== "string" ||
        !session.id.trim() ||
        typeof session.trainerId !== "string" ||
        !session.trainerId.trim() ||
        typeof session.startTime !== "string" ||
        typeof session.endTime !== "string"
    ) {
        throw new Error("Invalid session details.");
    }

    const start = timeToMinutes(session.startTime);
    const end = timeToMinutes(session.endTime);

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        end > 1440 ||
        start >= end
    ) {
        throw new Error("Invalid session time.");
    }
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

function createBookingData({
    date,
    session,
    customer,
    bookingId
}) {
    return {
        date,
        sessionId: session.id,
        sessionName: session.name,
        trainerId: session.trainerId,
        startTime: session.startTime,
        endTime: session.endTime,
        price: Number(session.price),
        customerName: customer.name.trim(),
        customerPhone: customer.phone.trim(),
        place: customer.place.trim(),
        status: "CONFIRMED",
        cancellationSecret: generateCancellationSecret(),
        createdAt: serverTimestamp()
    };
}

async function getTrainerOccupancies(date, trainerId) {
    const trainerQuery = query(
        getOccupancyCollection(date),
        where("trainerId", "==", trainerId)
    );

    const snapshot = await getDocs(trainerQuery);

    return snapshot.docs.map(normalizeDocument);
}

function assertSessionAvailable(session, occupancies, ignoredBookingId = null) {
    const conflict = occupancies.find(occupancy => {
        if (!isActiveOccupancy(occupancy)) {
            return false;
        }

        if (
            ignoredBookingId &&
            occupancy.bookingId === ignoredBookingId
        ) {
            return false;
        }

        return (
            occupancy.startTime === session.startTime &&
            occupancy.endTime === session.endTime
        );
    });

    if (conflict) {
        throw new Error(
            "This session has already been booked. Please refresh and choose another session."
        );
    }
}

export async function fetchStaffBookingsForDate(date) {
    validateDate(date);

    const bookingsQuery = query(
        getBookingsCollection(),
        where("date", "==", date)
    );

    const [bookingsSnapshot, occupancySnapshot] = await Promise.all([
        getDocs(bookingsQuery),
        getDocs(getOccupancyCollection(date))
    ]);

    return {
        bookings: bookingsSnapshot.docs.map(normalizeDocument),
        bookedSessions: occupancySnapshot.docs.map(snapshot => ({
            ...normalizeDocument(snapshot),
            sessionId: snapshot.id
        }))
    };
}

export async function fetchStaffBooking(bookingId) {
    if (!bookingId) {
        throw new Error("Booking ID is required.");
    }

    const snapshot = await getDoc(
        getBookingReference(bookingId)
    );

    if (!snapshot.exists()) {
        return null;
    }

    return {
        ...snapshot.data(),
        bookingId: snapshot.id
    };
}

export async function createStaffBookingRecord({
    date,
    session,
    customer
}) {
    validateDate(date);
    validateSession(session);

    if (
        !customer ||
        typeof customer.name !== "string" ||
        !customer.name.trim() ||
        typeof customer.phone !== "string" ||
        !/^\d{10}$/.test(customer.phone.trim()) ||
        typeof customer.place !== "string" ||
        !customer.place.trim()
    ) {
        throw new Error("Please provide valid customer details.");
    }

    if (
        !Number.isFinite(Number(session.price)) ||
        Number(session.price) < 0
    ) {
        throw new Error("Invalid session price.");
    }

    const bookingId = generateBookingId();

    const bookingReference = getBookingReference(bookingId);
    const occupancyReference = getOccupancyReference(
        date,
        session.id
    );

    const bookingData = createBookingData({
        date,
        session,
        customer,
        bookingId
    });

    const trainerOccupancies = await getTrainerOccupancies(
        date,
        session.trainerId
    );

    await runTransaction(db, async transaction => {
        const occupancySnapshot = await transaction.get(
            occupancyReference
        );

        if (
            occupancySnapshot.exists() &&
            isActiveOccupancy(occupancySnapshot.data())
        ) {
            throw new Error("This session has already been booked.");
        }

        assertSessionAvailable(session, trainerOccupancies);

        transaction.set(bookingReference, bookingData);

        transaction.set(occupancyReference, {
            bookingId,
            trainerId: session.trainerId,
            startTime: session.startTime,
            endTime: session.endTime,
            status: "CONFIRMED"
        });
    });

    return {
        bookingId,
        date,
        sessionId: session.id,
        status: "CONFIRMED"
    };
}

export async function cancelStaffBookingRecord(bookingId) {
    if (!bookingId) {
        throw new Error("Booking ID is required.");
    }

    const bookingReference = getBookingReference(bookingId);

    await runTransaction(db, async transaction => {
        const bookingSnapshot = await transaction.get(bookingReference);

        if (!bookingSnapshot.exists()) {
            throw new Error("Booking not found.");
        }

        const booking = bookingSnapshot.data();

        if (booking.status !== "CONFIRMED") {
            throw new Error("This booking is no longer active.");
        }

        const occupancyReference = getOccupancyReference(
            booking.date,
            booking.sessionId
        );

        const occupancySnapshot = await transaction.get(
            occupancyReference
        );

        if (!occupancySnapshot.exists()) {
            throw new Error("Booking availability could not be verified.");
        }

        const occupancy = occupancySnapshot.data();

        if (
            occupancy.bookingId !== bookingId ||
            !isActiveOccupancy(occupancy)
        ) {
            throw new Error("Booking availability could not be verified.");
        }

        transaction.update(bookingReference, {
            status: "CANCELLED",
            cancelledAt: serverTimestamp()
        });

        transaction.update(occupancyReference, {
            status: "CANCELLED"
        });
    });

    return { bookingId, status: "CANCELLED" };
}

export async function rescheduleStaffBookingRecord({
    bookingId,
    destinationDate,
    destinationSession
}) {
    if (!bookingId) {
        throw new Error("Booking ID is required.");
    }

    validateDate(destinationDate);
    validateSession(destinationSession);

    const newBookingId = generateBookingId();

    const oldBookingReference = getBookingReference(bookingId);
    const newBookingReference = getBookingReference(newBookingId);

    const destinationOccupancyReference = getOccupancyReference(
        destinationDate,
        destinationSession.id
    );

    const trainerOccupancies = await getTrainerOccupancies(
        destinationDate,
        destinationSession.trainerId
    );

    await runTransaction(db, async transaction => {
        const oldBookingSnapshot = await transaction.get(
            oldBookingReference
        );

        if (!oldBookingSnapshot.exists()) {
            throw new Error("Booking not found.");
        }

        const oldBooking = oldBookingSnapshot.data();

        if (oldBooking.status !== "CONFIRMED") {
            throw new Error("This booking is no longer active.");
        }

        if (
            oldBooking.date === destinationDate &&
            oldBooking.sessionId === destinationSession.id
        ) {
            throw new Error("Choose a different session.");
        }

        const oldOccupancyReference = getOccupancyReference(
            oldBooking.date,
            oldBooking.sessionId
        );

        const [
            oldOccupancySnapshot,
            destinationOccupancySnapshot
        ] = await Promise.all([
            transaction.get(oldOccupancyReference),
            transaction.get(destinationOccupancyReference)
        ]);

        if (!oldOccupancySnapshot.exists()) {
            throw new Error("Original booking availability could not be verified.");
        }

        const oldOccupancy = oldOccupancySnapshot.data();

        if (
            oldOccupancy.bookingId !== bookingId ||
            !isActiveOccupancy(oldOccupancy)
        ) {
            throw new Error("Original booking availability could not be verified.");
        }

        if (
            destinationOccupancySnapshot.exists() &&
            isActiveOccupancy(destinationOccupancySnapshot.data())
        ) {
            throw new Error("The selected destination session is already booked.");
        }

        assertSessionAvailable(destinationSession, trainerOccupancies);

        const newBookingData = {
            ...oldBooking,
            date: destinationDate,
            sessionId: destinationSession.id,
            sessionName: destinationSession.name,
            trainerId: destinationSession.trainerId,
            startTime: destinationSession.startTime,
            endTime: destinationSession.endTime,
            price: Number(destinationSession.price),
            status: "CONFIRMED",
            cancellationSecret: generateCancellationSecret(),
            createdAt: serverTimestamp()
        };

        transaction.update(oldBookingReference, {
            status: "CANCELLED",
            cancelledAt: serverTimestamp(),
            rescheduledTo: newBookingId
        });

        transaction.update(oldOccupancyReference, {
            status: "CANCELLED"
        });

        transaction.set(newBookingReference, newBookingData);

        transaction.set(destinationOccupancyReference, {
            bookingId: newBookingId,
            trainerId: destinationSession.trainerId,
            startTime: destinationSession.startTime,
            endTime: destinationSession.endTime,
            status: "CONFIRMED"
        });
    });

    return {
        oldBookingId: bookingId,
        bookingId: newBookingId,
        date: destinationDate,
        sessionId: destinationSession.id,
        status: "CONFIRMED"
    };
}

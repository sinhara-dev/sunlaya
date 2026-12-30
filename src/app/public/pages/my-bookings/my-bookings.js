import {
    getBookedSession
} from "../../../../domain/booking/booking-service.js";

import {
    getTrainerById
} from "../../../../domain/trainer/trainer-service.js";

import {
    readLocalBookings,
    saveLocalBookings
} from "./my-bookings-storage.js";

import {
    renderMyBookings,
    renderBookings
} from "./my-bookings-view.js";

import {
    initializeBookingCancellation
} from "./my-bookings-cancellation.js";


export { renderMyBookings };


export function initializeMyBookings(container) {
    const page = container.querySelector("#my-bookings-page");

    if (!page) {
        throw new Error("My Bookings page was not found.");
    }

    const listContainer = page.querySelector("#my-bookings-list");
    const overlay = page.querySelector("#booking-cancel-overlay");

    let bookings = [];
    let destroyed = false;

    function handleBookingCancelled(cancelledBooking) {
        bookings = bookings.map(booking =>
            booking.bookingId === cancelledBooking.bookingId
                ? {
                    ...booking,
                    status: "CANCELLED"
                }
                : booking
        );

        saveLocalBookings(bookings);

        renderBookings(listContainer, bookings);
    }

    const cleanupCancellation = initializeBookingCancellation({
        page,
        overlay,
        getBookings: () => bookings,
        onBookingCancelled: handleBookingCancelled
    });

    async function loadBookingDetails() {
        const results = await Promise.all(
            bookings.map(async booking => {
                const isCancelled = booking.status === "CANCELLED";

                const [occupancyResult, trainerResult] =
                    await Promise.allSettled([
                        isCancelled
                            ? Promise.resolve(null)
                            : getBookedSession(
                                booking.date,
                                booking.sessionId
                            ),

                        getTrainerById(booking.trainerId)
                    ]);

                if (destroyed) return null;

                // Preserve locally stored cancellation status.
                let status = isCancelled
                    ? "CANCELLED"
                    : "UNVERIFIED";

                let trainerName = null;

                // Verify only confirmed bookings.
                if (!isCancelled) {
                    if (occupancyResult.status === "fulfilled") {
                        const occupancy = occupancyResult.value;

                        if (
                            occupancy &&
                            occupancy.bookingId === booking.bookingId
                        ) {
                            const occupancyStatus =
                                occupancy.status ?? "CONFIRMED";

                            if (
                                ["CONFIRMED", "CANCELLED"]
                                    .includes(occupancyStatus)
                            ) {
                                status = occupancyStatus;
                            }
                        }
                    } else {
                        console.error(
                            "Unable to verify booking status:",
                            booking.bookingId,
                            occupancyResult.reason
                        );
                    }
                }

                if (trainerResult.status === "fulfilled") {
                    trainerName =
                        trainerResult.value?.name ?? null;
                } else {
                    console.error(
                        "Unable to load trainer:",
                        booking.trainerId,
                        trainerResult.reason
                    );
                }

                return {
                    ...booking,
                    status,
                    trainerName,
                    trainerLoading: false
                };
            })
        );

        if (destroyed) return;

        bookings = results.filter(Boolean);

        // Persist the latest verified statuses.
        saveLocalBookings(bookings);

        renderBookings(listContainer, bookings);
    }

    // Render immediately from localStorage.
    bookings = readLocalBookings().map(booking => ({
        ...booking,
        status: booking.status === "CANCELLED"
            ? "CANCELLED"
            : "LOADING",
        trainerLoading: true
    })).sort((a, b) => {
        return a.date.localeCompare(b.date) ||
            a.startTime.localeCompare(b.startTime);
    });

    renderBookings(listContainer, bookings);

    // Fetch status and trainer details in the background.
    loadBookingDetails();

    return function cleanupMyBookings() {
        destroyed = true;
        cleanupCancellation();
    };
}
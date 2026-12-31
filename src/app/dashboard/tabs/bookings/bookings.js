import {
    initializeCalendar
} from "./calendar/calendar.js";

import {
    initializeSessions
} from "./sessions/sessions.js";

import {
    initializeCreateBooking
} from "./create/create-booking.js";

import {
    initializeCancelBooking
} from "./cancel/cancel-booking.js";

import {
    initializeRescheduleBooking
} from "./reschedule/reschedule-booking.js";

export function renderBookings() {
    return `
        <section class="tab-page bookings-page">
            <header class="bookings-page-header">
                <div>
                    <h1 class="tab-page-title">Bookings</h1>
                    <p class="tab-page-description">
                        View and manage customer bookings.
                    </p>
                </div>
            </header>

            <div class="bookings-calendar-section">
                <div data-bookings-calendar></div>
            </div>

            <div
                class="bookings-sessions-section"
                data-bookings-sessions
            ></div>
        </section>
    `;
}

export function initializeBookings(container) {
    if (!container) {
        throw new Error(
            "Bookings initialization requires a container."
        );
    }

    const calendarContainer = container.querySelector(
        "[data-bookings-calendar]"
    );

    const sessionsContainer = container.querySelector(
        "[data-bookings-sessions]"
    );

    if (!calendarContainer || !sessionsContainer) {
        throw new Error(
            "Bookings calendar or sessions container is missing."
        );
    }

    let destroyed = false;

    // Initialize booking dialogs.
    const createBooking = initializeCreateBooking({
        onCreated: async ({ date }) => {
            await refreshDate(date);
        }
    });

    const cancelBooking = initializeCancelBooking({
        onCancelled: async ({ date }) => {
            await refreshDate(date);
        }
    });

    const rescheduleBooking = initializeRescheduleBooking({
        onRescheduled: async ({ oldDate, destinationDate }) => {
            const currentDate = calendar.getSelectedDate();

            // The calendar normally remains on the original booking date.
            // Refresh whichever affected date is currently displayed.
            if (
                currentDate === oldDate ||
                currentDate === destinationDate
            ) {
                await refreshDate(currentDate);
            }
        }
    });

    // Initialize sessions and connect their actions to the dialogs.
    const sessions = initializeSessions(sessionsContainer, {
        onSelectSession: (session, date) => {
            createBooking.open(session, date);
        },

        onCancelBooking: booking => {
            cancelBooking.open(booking);
        },

        onRescheduleBooking: booking => {
            rescheduleBooking.open(booking);
        }
    });

    // Initialize the calendar after sessions so its initial date can load.
    const calendar = initializeCalendar(
        calendarContainer,
        date => {
            sessions.showDate(date);
        }
    );

    async function refreshDate(date) {
        if (destroyed || !date) {
            return;
        }

        await sessions.showDate(date, {
            forceRefresh: true
        });
    }

    return {
        refresh: () => {
            const date = calendar.getSelectedDate();

            if (date) {
                return refreshDate(date);
            }
        },

        getSelectedDate: () => calendar.getSelectedDate(),

        destroy() {
            if (destroyed) {
                return;
            }

            destroyed = true;

            calendar.destroy();
            sessions.destroy();

            createBooking.destroy();
            cancelBooking.destroy();
            rescheduleBooking.destroy();
        }
    };
}

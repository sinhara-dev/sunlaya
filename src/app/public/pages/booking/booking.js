
import {
    initializeBookingCalendar
} from "./calendar/calendar.js";

import {
    initializeBookingSessions
} from "./sessions/sessions.js";

import {
    initializeBookingCustomer
} from "./customer/customer.js";

export function renderBooking() {
    return `
        <main class="booking-page">
            <section class="booking-intro">
                <span class="booking-eyebrow">SUNLAYA · APPOINTMENTS</span>

                <h1>Book a Session</h1>

                <p>
                    Choose a date and find a session that works for you.
                </p>
            </section>

            <!-- Step 01: Heading only -->
            <section
                class="booking-calendar-heading-section"
                aria-labelledby="booking-calendar-heading"
            >
                <div class="booking-section-heading">
                    <span class="booking-step">01</span>

                    <div>
                        <h2 id="booking-calendar-heading">
                            Select a date
                        </h2>

                        <p>Choose an available date from the calendar.</p>
                    </div>
                </div>
            </section>

            <!-- Calendar: separate ivory section -->
            <section
                class="booking-calendar-content-section"
                aria-label="Calendar date selection"
            >
                <div id="booking-calendar"></div>
            </section>

            <!-- Step 02: Available sessions -->
            <section
                class="booking-sessions-section"
                id="booking-sessions-section"
                aria-labelledby="booking-sessions-heading"
            >
                <div class="booking-sessions-heading-section">
                    <div class="booking-section-heading">
                        <span class="booking-step">02</span>

                        <div>
                            <h2 id="booking-sessions-heading">
                                Available sessions
                            </h2>

                            <p>Select a session to continue.</p>
                        </div>
                    </div>
                </div>

                <div class="booking-sessions-content-section">
                    <div id="booking-sessions">
                        <p class="booking-empty-message">
                            Select a date to view available sessions.
                        </p>
                    </div>
                </div>
            </section>

            <!-- Step 03: Customer details -->
            <section
                class="booking-form-section"
                id="booking-form-section"
                hidden
                aria-labelledby="booking-form-heading"
            >
                <div class="booking-form-heading-section">
                    <div class="booking-section-heading">
                        <span class="booking-step">03</span>

                        <div>
                            <h2 id="booking-form-heading">
                                Your details
                            </h2>

                            <p>Enter your details to complete the booking.</p>
                        </div>
                    </div>
                </div>

                <div class="booking-form-content-section">
                    <div id="booking-selected-session"></div>

                    <div id="booking-form-container"></div>

                    <div
                        id="booking-result"
                        class="booking-result"
                        role="status"
                        aria-live="polite"
                        hidden
                    ></div>
                </div>
            </section>

        </main>
    `;
}


export function initializeBooking(container) {
    const calendarContainer = container.querySelector(
        "#booking-calendar"
    );

    const sessionsContainer = container.querySelector(
        "#booking-sessions"
    );

    const bookingFormSection = container.querySelector(
        "#booking-form-section"
    );

    const customerController = initializeBookingCustomer(
        bookingFormSection,
        handleBookingSuccess
    );

    let calendarController = null;

    // ----------------------------------------------
    // Handle selected date
    // ----------------------------------------------

    function handleDateSelect(date, dateData) {
        customerController.reset();

        if (!date) {
            sessionsContainer.innerHTML = `
                <p class="booking-empty-message">
                    Select a date to view available sessions.
                </p>
            `;

            return;
        }

        sessionsContainer.dataset.date = date;
        sessionsController.showDate(date, dateData);
    }

    // ----------------------------------------------
    // Handle selected session
    // ----------------------------------------------

    function handleSessionSelect({ date, session }) {
        customerController.showSession({ date, session });

        bookingFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function handleBookingSuccess(booking) {
        sessionsController.markSessionBooked(booking);

        calendarController?.refreshDate(booking.date);
    }

    // ----------------------------------------------
    // Initialize sessions
    // ----------------------------------------------

    const sessionsController = initializeBookingSessions(
        sessionsContainer,
        handleSessionSelect
    );

    // ----------------------------------------------
    // Initialize calendar
    // ----------------------------------------------

    calendarController = initializeBookingCalendar(
        calendarContainer,
        handleDateSelect
    );

    // ----------------------------------------------
    // Cleanup
    // ----------------------------------------------

    return function cleanup() {
        calendarController.cleanup();
        sessionsController.cleanup();
        customerController.cleanup();
    };
}


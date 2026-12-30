
import {
    initializeBookingCalendar
} from "./calendar/calendar.js";

import {
    initializeBookingSessions
} from "./sessions/sessions.js";

import {
    getTrainerById
} from "../../../../domain/trainer/trainer-service.js";

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function renderSessionSummarySkeleton() {
    return `
        <div class="booking-summary-skeleton" aria-label="Loading session details">
            <div class="skeleton-line skeleton-session-name"></div>
            <div class="skeleton-line skeleton-trainer"></div>
            <div class="skeleton-line skeleton-date"></div>
            <div class="skeleton-line skeleton-time"></div>
            <div class="skeleton-line skeleton-price"></div>
        </div>
    `;
}

function renderSessionSummary({
    sessionName,
    trainerName,
    date,
    startTime,
    endTime,
    price
}) {
    return `
        <div class="booking-session-summary">
            <h3>${escapeHTML(sessionName)}</h3>

            <div class="booking-summary-details">
                <p>
                    <span>Trainer</span>
                    <strong>${escapeHTML(trainerName)}</strong>
                </p>
                <p>
                    <span>Date</span>
                    <strong>${escapeHTML(date)}</strong>
                </p>
                <p>
                    <span>Time</span>
                    <strong>${escapeHTML(`${startTime} – ${endTime}`)}</strong>
                </p>
                <p>
                    <span>Price</span>
                    <strong>${escapeHTML(price)}</strong>
                </p>
            </div>
        </div>
    `;
}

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
                </div>
            </section>

            <div
                id="booking-result"
                class="booking-result"
                role="status"
                aria-live="polite"
                hidden
            ></div>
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

    const selectedSessionContainer = container.querySelector(
        "#booking-selected-session"
    );


    // ----------------------------------------------
    // Initialize sessions
    // ----------------------------------------------

    const sessionsController = initializeBookingSessions(
        sessionsContainer,
        handleSessionSelect
    );

    let selectionRequestId = 0;

    // ----------------------------------------------
    // Handle selected date
    // ----------------------------------------------

function handleDateSelect(date, dateData) {
    // Invalidate any trainer lookup for the previously selected session.
    selectionRequestId++;

    bookingFormSection.hidden = true;
    selectedSessionContainer.innerHTML = "";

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

async function handleSessionSelect({ date, session }) {
    const currentRequestId = ++selectionRequestId;

    bookingFormSection.hidden = false;

    // Display the summary skeleton while the trainer is being fetched.
    selectedSessionContainer.innerHTML = renderSessionSummarySkeleton();

    try {
        const trainer = await getTrainerById(session.trainerId);

        // Ignore results from an outdated selection.
        if (currentRequestId !== selectionRequestId) {
            return;
        }

        const selectedDate = new Date(`${date}T00:00:00`);

        const formattedDate = new Intl.DateTimeFormat("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(selectedDate);

        const formattedPrice = new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(session.price);

        selectedSessionContainer.innerHTML = renderSessionSummary({
            sessionName: session.name,
            trainerName: trainer.name,
            date: formattedDate,
            startTime: session.startTime,
            endTime: session.endTime,
            price: formattedPrice
        });

        bookingFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    } catch (error) {
        if (currentRequestId !== selectionRequestId) {
            return;
        }

        console.error("Failed to load selected session details:", error);

        selectedSessionContainer.innerHTML = `
            <p class="booking-error-message">
                We couldn't load this session's details.
                Please select another session or try again.
            </p>
        `;
    }
}


    // ----------------------------------------------
    // Initialize calendar
    // ----------------------------------------------

    const cleanupCalendar = initializeBookingCalendar(
        calendarContainer,
        handleDateSelect
    );


    // ----------------------------------------------
    // Cleanup
    // ----------------------------------------------

    return function cleanup() {
        cleanupCalendar();
        sessionsController.cleanup();
    };
}

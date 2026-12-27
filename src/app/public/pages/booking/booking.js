import {
    initializeBookingCalendar
} from "./calendar/calendar.js";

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

            <section
                class="booking-section booking-calendar-section"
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

                <div id="booking-calendar"></div>
            </section>

            <section
                class="booking-section booking-sessions-section"
                id="booking-sessions-section"
                aria-labelledby="booking-sessions-heading"
            >
                <div class="booking-section-heading">
                    <span class="booking-step">02</span>

                    <div>
                        <h2 id="booking-sessions-heading">
                            Available sessions
                        </h2>

                        <p>Select a session to continue.</p>
                    </div>
                </div>

                <div id="booking-sessions">
                    <p class="booking-empty-message">
                        Select a date to view available sessions.
                    </p>
                </div>
            </section>

            <section
                class="booking-section booking-form-section"
                id="booking-form-section"
                hidden
                aria-labelledby="booking-form-heading"
            >
                <div class="booking-section-heading">
                    <span class="booking-step">03</span>

                    <div>
                        <h2 id="booking-form-heading">
                            Your details
                        </h2>

                        <p>Enter your details to complete the booking.</p>
                    </div>
                </div>

                <div id="booking-selected-session"></div>

                <div id="booking-form-container"></div>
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

    return initializeBookingCalendar(
        calendarContainer,
        date => {
            sessionsContainer.dataset.date = date;

            const selectedDate = new Date(`${date}T00:00:00`);

            const formattedDate = new Intl.DateTimeFormat(
                "en-IN",
                {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                }
            ).format(selectedDate);

            sessionsContainer.innerHTML = "";

            const message = document.createElement("p");
            message.className = "booking-empty-message";
            message.textContent =
                `Selected ${formattedDate}. Sessions will appear here.`;

            sessionsContainer.appendChild(message);
        }
    );
}
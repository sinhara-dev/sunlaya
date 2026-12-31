function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

function formatTime(time) {
    if (!time || !/^\d{2}:\d{2}$/.test(time)) {
        return "";
    }

    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();

    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    });
}

function formatDate(date) {
    if (!date) {
        return "";
    }

    return new Date(`${date}T12:00:00`).toLocaleDateString(
        "en-IN",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}

export function renderRescheduleBookingModal() {
    return `
        <div
            class="reschedule-booking-backdrop"
            data-reschedule-backdrop
            hidden
        >
            <section
                class="reschedule-booking-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="reschedule-booking-title"
            >
                <header class="reschedule-booking-header">
                    <div>
                        <h2 id="reschedule-booking-title">
                            Reschedule booking
                        </h2>

                        <p>
                            Choose a new date and available session.
                        </p>
                    </div>

                    <button
                        type="button"
                        class="reschedule-booking-close"
                        data-reschedule-close
                        aria-label="Close"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            width="20"
                            height="20"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                        >
                            <path d="m18 6-12 12M6 6l12 12"/>
                        </svg>
                    </button>
                </header>

                <div
                    class="reschedule-booking-current"
                    data-reschedule-current
                ></div>

                <label class="reschedule-booking-date-field">
                    <span>New date</span>

                    <input
                        type="date"
                        data-reschedule-date
                        required
                    />
                </label>

                <div class="reschedule-booking-available">
                    <div class="reschedule-booking-section-heading">
                        <h3>Available sessions</h3>
                        <span data-reschedule-session-count></span>
                    </div>

                    <div
                        class="reschedule-booking-sessions"
                        data-reschedule-sessions
                    ></div>
                </div>

                <p
                    class="reschedule-booking-error"
                    data-reschedule-error
                    role="alert"
                    hidden
                ></p>

                <footer class="reschedule-booking-actions">
                    <button
                        type="button"
                        class="reschedule-booking-cancel"
                        data-reschedule-close
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        class="reschedule-booking-confirm"
                        data-reschedule-confirm
                        disabled
                    >
                        Confirm reschedule
                    </button>
                </footer>
            </section>
        </div>
    `;
}

export function renderCurrentBooking(booking) {
    return `
        <div class="reschedule-booking-current-details">
            <span>Current booking</span>

            <strong>
                ${escapeHTML(
                    booking.sessionName ??
                    booking.name ??
                    "Training session"
                )}
            </strong>

            <div>
                ${escapeHTML(formatDate(booking.date))}
                <span>·</span>
                ${escapeHTML(formatTime(booking.startTime))}
                –
                ${escapeHTML(formatTime(booking.endTime))}
            </div>

            <small>
                ${escapeHTML(booking.customer?.name ?? booking.customerName ?? "Customer")}
                ·
                ${escapeHTML(booking.trainerName ?? "Trainer")}
            </small>
        </div>
    `;
}

export function renderRescheduleSession(session, index) {
    return `
        <button
            type="button"
            class="reschedule-booking-session"
            data-reschedule-session-index="${index}"
            aria-pressed="false"
        >
            <span class="reschedule-booking-session-main">
                <strong>
                    ${escapeHTML(
                        session.name ??
                        session.sessionName ??
                        "Training session"
                    )}
                </strong>

                <small>
                    ${escapeHTML(session.trainerName ?? "Trainer")}
                </small>
            </span>

            <span class="reschedule-booking-session-meta">
                <span>
                    ${escapeHTML(formatTime(session.startTime))}
                    –
                    ${escapeHTML(formatTime(session.endTime))}
                </span>

                ${session.price != null ? `
                    <strong>
                        ${escapeHTML(
                            Number(session.price).toLocaleString("en-IN", {
                                style: "currency",
                                currency: "INR",
                                maximumFractionDigits: 0
                            })
                        )}
                    </strong>
                ` : ""}
            </span>
        </button>
    `;
}

export function renderRescheduleSessions(sessions) {
    if (!sessions.length) {
        return `
            <div class="reschedule-booking-empty">
                No available sessions on this date.
            </div>
        `;
    }

    return sessions
        .map(renderRescheduleSession)
        .join("");
}

export function renderRescheduleLoading() {
    return `
        <div class="reschedule-booking-session-skeleton"></div>
        <div class="reschedule-booking-session-skeleton"></div>
        <div class="reschedule-booking-session-skeleton"></div>
    `;
}

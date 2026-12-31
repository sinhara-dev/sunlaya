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

export function renderCancelBookingModal() {
    return `
        <div
            class="cancel-booking-backdrop"
            data-cancel-booking-backdrop
            hidden
        >
            <section
                class="cancel-booking-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cancel-booking-title"
            >
                <header class="cancel-booking-header">
                    <div class="cancel-booking-icon">
                        <svg
                            viewBox="0 0 24 24"
                            width="22"
                            height="22"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path d="M12 9v4"/>
                            <path d="M12 17h.01"/>
                            <path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z"/>
                        </svg>
                    </div>

                    <button
                        type="button"
                        class="cancel-booking-close"
                        data-cancel-booking-close
                        aria-label="Close"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            width="19"
                            height="19"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                        >
                            <path d="m18 6-12 12M6 6l12 12"/>
                        </svg>
                    </button>
                </header>

                <h2 id="cancel-booking-title">
                    Cancel this booking?
                </h2>

                <p class="cancel-booking-description">
                    This will release the session slot so it can be booked again.
                </p>

                <div
                    class="cancel-booking-details"
                    data-cancel-booking-details
                ></div>

                <p
                    class="cancel-booking-error"
                    data-cancel-booking-error
                    role="alert"
                    hidden
                ></p>

                <footer class="cancel-booking-actions">
                    <button
                        type="button"
                        class="cancel-booking-keep"
                        data-cancel-booking-close
                    >
                        Keep booking
                    </button>

                    <button
                        type="button"
                        class="cancel-booking-confirm"
                        data-cancel-booking-confirm
                    >
                        Cancel booking
                    </button>
                </footer>
            </section>
        </div>
    `;
}

export function renderCancelBookingDetails(booking) {
    return `
        <div class="cancel-booking-detail">
            <span>Customer</span>
            <strong>
                ${escapeHTML(
                    booking.customer?.name ??
                    booking.customerName ??
                    "Customer"
                )}
            </strong>
        </div>

        <div class="cancel-booking-detail">
            <span>Session</span>
            <strong>
                ${escapeHTML(
                    booking.sessionName ??
                    booking.name ??
                    "Training session"
                )}
            </strong>
        </div>

        <div class="cancel-booking-detail">
            <span>Date</span>
            <strong>${escapeHTML(formatDate(booking.date))}</strong>
        </div>

        <div class="cancel-booking-detail">
            <span>Time</span>
            <strong>
                ${escapeHTML(formatTime(booking.startTime))}
                –
                ${escapeHTML(formatTime(booking.endTime))}
            </strong>
        </div>

        <div class="cancel-booking-detail">
            <span>Trainer</span>
            <strong>
                ${escapeHTML(booking.trainerName ?? "Trainer")}
            </strong>
        </div>
    `;
}

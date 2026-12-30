
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatTime(time) {
    const [hour, minute] = time.split(":").map(Number);
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return `${displayHour}:${String(minute).padStart(2, "0")} ${period}`;
}

export function renderSessionSummarySkeleton() {
    return `
        <div class="customer-summary-skeleton"
             aria-label="Loading session details">
            <div class="skeleton-line skeleton-session-name"></div>
            <div class="skeleton-line skeleton-summary-detail"></div>
            <div class="skeleton-line skeleton-summary-detail"></div>
            <div class="skeleton-line skeleton-summary-detail"></div>
        </div>
    `;
}

export function renderSessionSummary({
    sessionName,
    trainerName,
    date,
    startTime,
    endTime,
    price
}) {
    return `
        <div class="customer-session-summary">

            <h3>${escapeHTML(sessionName)}</h3>

            <div class="customer-summary-grid">

                <div class="customer-summary-item">
                    <span class="customer-summary-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <rect x="3" y="5" width="18" height="16"
                                  rx="2"/>
                            <path d="M16 3v4M8 3v4M3 10h18"/>
                        </svg>
                    </span>
                    <span>${escapeHTML(date)}</span>
                </div>

                <div class="customer-summary-item">
                    <span class="customer-summary-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="9"/>
                            <path d="M12 7v5l3 2"/>
                        </svg>
                    </span>
                    <span>
                        ${escapeHTML(formatTime(startTime))}
                        –
                        ${escapeHTML(formatTime(endTime))}
                    </span>
                </div>

                <div class="customer-summary-item">
                    <span class="customer-summary-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <circle cx="12" cy="8" r="4"/>
                            <path d="M4 21a8 8 0 0 1 16 0"/>
                        </svg>
                    </span>
                    <span>${escapeHTML(trainerName)}</span>
                </div>

                <div class="customer-summary-item">
                    <span class="customer-summary-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                        </svg>
                    </span>
                    <span>${escapeHTML(price)}</span>
                </div>

            </div>
        </div>
    `;
}

export function renderBookingSuccess({ sessionName, date }) {
    return `
        <div class="customer-booking-success">

            <div class="customer-success-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="m7 12 3 3 7-7"/>
                </svg>
            </div>

            <h3 data-i18n="bookingConfirmrd">Booking confirmed</h3>

            <p>
                Your booking for
                <strong>${escapeHTML(sessionName)}</strong>
                on ${escapeHTML(date)} has been successfully completed.
            </p>

            <p class="customer-success-note" data-i18n="customerSuccessNote">
                Keep this device's browser data to retain access to
                your booking details.
            </p>

        </div>
    `;
}

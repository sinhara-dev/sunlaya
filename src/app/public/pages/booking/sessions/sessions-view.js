
// --------------------------------------------------
// Formatting helpers
// --------------------------------------------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}


function formatTime(time) {
    if (typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time)) {
        return time ?? "";
    }

    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();

    date.setHours(hours, minutes, 0, 0);

    return new Intl.DateTimeFormat("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }).format(date);
}


function formatPrice(price) {
    const amount = Number(price);

    if (!Number.isFinite(amount)) {
        return "";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(amount);
}


function formatDate(date) {
    const [year, month, day] = date.split("-").map(Number);

    return new Intl.DateTimeFormat("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date(year, month - 1, day));
}


// --------------------------------------------------
// Empty state
// --------------------------------------------------

export function renderSessionsEmpty(message) {
    return `
        <p class="booking-empty-message">
            ${escapeHTML(message)}
        </p>
    `;
}


// --------------------------------------------------
// Individual session card
// --------------------------------------------------

function renderSessionCard(session) {
    const isBooked = session.isBooked;

    const classes = [
        "booking-session-card",
        isBooked ? "booking-session-card--booked" : ""
    ].filter(Boolean).join(" ");

    const time = [
        formatTime(session.startTime),
        formatTime(session.endTime)
    ].filter(Boolean).join(" – ");

    const price = formatPrice(session.price);

    return `
        <button
            type="button"
            class="${classes}"
            data-session-id="${escapeHTML(session.id)}"
            ${isBooked ? "disabled" : ""}
            aria-label="${escapeHTML(session.name)}. ${isBooked ? "Fully booked" : "Select session"}"
        >
            <span class="booking-session-card-main">
                <span class="booking-session-name">
                    ${escapeHTML(session.name)}
                </span>

                <span class="booking-session-time">
                    ${escapeHTML(time)}
                </span>
            </span>

            <span class="booking-session-card-meta">
                ${price
                    ? `<span class="booking-session-price">${escapeHTML(price)}</span>`
                    : ""
                }

                <span class="booking-session-status">
                    ${isBooked ? "Booked" : "Select"}
                </span>
            </span>
        </button>
    `;
}


// --------------------------------------------------
// Sessions list
// --------------------------------------------------

export function renderSessions({ date, sessions = [] }) {
    const availableSessions = sessions.filter(
        session => !session.isBooked
    );

    const bookedSessions = sessions.filter(
        session => session.isBooked
    );

    if (sessions.length === 0) {
        return renderSessionsEmpty(
            "No sessions are scheduled for this date."
        );
    }

    return `
        <div class="booking-sessions-list">

            <p class="booking-sessions-date">
                ${escapeHTML(formatDate(date))}
            </p>

            ${availableSessions.length > 0
                ? `
                    <div class="booking-sessions-group">
                        ${availableSessions
                            .map(renderSessionCard)
                            .join("")}
                    </div>
                `
                : ""
            }

            ${bookedSessions.length > 0
                ? `
                    <div class="booking-sessions-booked">
                        <p class="booking-sessions-group-label">
                            Fully booked
                        </p>

                        <div class="booking-sessions-group">
                            ${bookedSessions
                                .map(renderSessionCard)
                                .join("")}
                        </div>
                    </div>
                `
                : ""
            }

            ${availableSessions.length === 0
                ? `
                    <p class="booking-empty-message">
                        All sessions for this date are fully booked.
                    </p>
                `
                : ""
            }

        </div>
    `;
}

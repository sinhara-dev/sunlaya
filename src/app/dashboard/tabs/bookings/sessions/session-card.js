
import { renderIcon } from "../shared/icons.js";

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatPrice(price) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(Number(price) || 0);
}

function formatTime(time) {
    if (!time || !/^\d{2}:\d{2}$/.test(time)) {
        return escapeHTML(time || "—");
    }

    const [hours, minutes] = time.split(":").map(Number);

    return new Intl.DateTimeFormat("en", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }).format(new Date(2000, 0, 1, hours, minutes));
}

function renderDetail(icon, value, className = "") {
    return `
        <div class="booking-card-detail ${className}">
            ${renderIcon(icon)}
            <span>${value}</span>
        </div>
    `;
}

function renderSessionName(name) {
    return `
        <h3 class="booking-session-name">
            ${escapeHTML(name || "Session")}
        </h3>
    `;
}

export function renderAvailableSessionCard(session) {
    return `
        <button
            type="button"
            class="booking-session-card booking-session-card-available"
            data-session-id="${escapeHTML(session.id)}"
        >
            ${renderSessionName(session.name)}

            <div class="booking-session-card-header">
                <span class="booking-session-time">
                    ${renderIcon("clock")}
                    ${formatTime(session.startTime)}
                    – ${formatTime(session.endTime)}
                </span>

                <span class="booking-session-price">
                    ${formatPrice(session.price)}
                </span>
            </div>

            <div class="booking-session-card-details">
                ${renderDetail(
                    "user",
                    escapeHTML(session.trainerName || "Unknown trainer")
                )}
            </div>

            <span class="booking-session-select-hint">
                Select session
            </span>
        </button>
    `;
}

export function renderBookedSessionCard(booking) {
    const phone = String(booking.customerPhone || "").replace(/\D/g, "");

    return `
        <article class="booking-session-card booking-session-card-booked">
            ${renderSessionName(booking.sessionName)}

            <div class="booking-session-card-header">
                <span class="booking-session-time">
                    ${renderIcon("clock")}
                    ${formatTime(booking.startTime)}
                    – ${formatTime(booking.endTime)}
                </span>

                <span class="booking-session-status">
                    Booked
                </span>
            </div>

            <div class="booking-session-customer">
                ${renderIcon("user")}
                <strong>${escapeHTML(booking.customerName)}</strong>
                <span class="booking-session-place">
                    ${renderIcon("map-pin")}
                    ${escapeHTML(booking.place)}
                </span>
            </div>

            <div class="booking-session-card-details">
                ${renderDetail(
                    "phone",
                    phone
                        ? `<a href="tel:${phone}">${escapeHTML(booking.customerPhone)}</a>`
                        : escapeHTML(booking.customerPhone || "—")
                )}

                ${renderDetail(
                    "user",
                    escapeHTML(booking.trainerName || "Unknown trainer")
                )}

                ${renderDetail(
                    "tag",
                    formatPrice(booking.price)
                )}
            </div>

            <div class="booking-session-card-actions">
                <button
                    type="button"
                    class="booking-session-action booking-session-action-reschedule"
                    data-booking-action="reschedule"
                    data-booking-id="${escapeHTML(booking.bookingId)}"
                >
                    ${renderIcon("refresh")}
                    Reschedule
                </button>

                <button
                    type="button"
                    class="booking-session-action booking-session-action-cancel"
                    data-booking-action="cancel"
                    data-booking-id="${escapeHTML(booking.bookingId)}"
                >
                    ${renderIcon("close")}
                    Cancel
                </button>
            </div>
        </article>
    `;
}

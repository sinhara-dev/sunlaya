function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function getDurationUnits(session) {
    const [startHour, startMinute] = session.startTime
        .split(":")
        .map(Number);

    const [endHour, endMinute] = session.endTime
        .split(":")
        .map(Number);

    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    const durationMinutes = Math.max(
        60,
        endMinutes - startMinutes
    );

    return Math.max(2, Math.ceil(durationMinutes / 30));
}

function formatDuration(session) {
    const [startHour, startMinute] = session.startTime.split(":").map(Number);
    const [endHour, endMinute] = session.endTime.split(":").map(Number);

    const minutes = (endHour * 60 + endMinute) -
        (startHour * 60 + startMinute);

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours && remainingMinutes) {
        return `${hours}h ${remainingMinutes}m`;
    }

    if (hours) {
        return `${hours}h`;
    }

    return `${remainingMinutes}m`;
}

function formatTime(time) {
    const [hour, minute] = time.split(":").map(Number);

    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return `${displayHour}:${String(minute).padStart(2, "0")} ${period}`;
}

function formatPrice(price) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(price);
}

function renderSessionCard(session, selectedSessionId, durationUnits) {
    const booked = session.isBooked;
    const selected = !booked && session.id === selectedSessionId;

    const startTime = formatTime(session.startTime);
    const endTime = formatTime(session.endTime);

    return `
        <button
            type="button"
            class="booking-session-card${booked ? " is-booked" : ""}${selected ? " is-selected" : ""}"
            data-session-id="${escapeHTML(session.id)}"
            style="--session-span: ${durationUnits}"
            ${booked ? "disabled" : ""}
            aria-pressed="${selected}"
            aria-label="${escapeHTML(session.name)}, ${escapeHTML(startTime)} to ${escapeHTML(endTime)}, ${escapeHTML(formatDuration(session))}, ${escapeHTML(session.trainerName)}, ${escapeHTML(formatPrice(session.price))}${booked ? ", booked" : selected ? ", selected" : ""}"
        >
            <span class="booking-session-card__name">
                ${escapeHTML(session.name)}
            </span>

            <span class="booking-session-card__time-row">
                <span class="booking-session-card__time">
                    <svg class="booking-session-card__icon"
                         viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="12" r="9"></circle>
                        <path d="M12 7v5l3 2"></path>
                    </svg>
                    <strong>
                        ${escapeHTML(startTime)}
                        – ${escapeHTML(endTime)}
                    </strong>
                </span>

                <span class="booking-session-card__duration">
                    <svg class="booking-session-card__icon"
                         viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 3h12M6 21h12"></path>
                        <path d="M7 3v3a5 5 0 0 0 2 4l3 2-3 2a5 5 0 0 0-2 4v3"></path>
                        <path d="M17 3v3a5 5 0 0 1-2 4l-3 2 3 2a5 5 0 0 1 2 4v3"></path>
                    </svg>
                    ${escapeHTML(formatDuration(session))}
                </span>
            </span>

            <span class="booking-session-card__footer">
                <strong class="booking-session-card__price">
                    ${escapeHTML(formatPrice(session.price))}
                </strong>

                <span class="booking-session-card__trainer">
                    <svg class="booking-session-card__icon"
                         viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="8" r="3.5"></circle>
                        <path d="M5 21v-2a7 7 0 0 1 14 0v2"></path>
                    </svg>
                    <span>${escapeHTML(session.trainerName)}</span>
                </span>
            </span>

            ${booked ? `
                <span class="booking-session-card__status">
                    Booked
                </span>
            ` : ""}
        </button>
    `;
}

export function renderSessionsEmpty(message) {
    return `
        <p class="booking-empty-message">
            ${escapeHTML(message)}
        </p>
    `;
}

export function renderSessionsError(message) {
    return `
        <p class="booking-error-message">
            ${escapeHTML(message)}
        </p>
    `;
}

export function renderSessions({
    sessions = [],
    selectedSessionId = null
}) {
    if (sessions.length === 0) {
        return renderSessionsEmpty(
            "No sessions are scheduled for this date."
        );
    }

    const durationUnits = sessions.map(getDurationUnits);
    const uniqueDurations = new Set(durationUnits);

    // Equal-duration sessions use two compact columns.
    // Mixed durations use the longest duration as the full grid width.
    const equalDurations = uniqueDurations.size === 1;

    const gridColumns = equalDurations
        ? 2
        : Math.max(...durationUnits);

    const availableSessions = sessions.filter(
        session => !session.isBooked
    );

    const bookedSessions = sessions.filter(
        session => session.isBooked
    );

    const renderGroup = (items, title, isBooked = false) => {
        if (items.length === 0) {
            return "";
        }

        return `
            <div class="booking-session-group">
                ${title ? `
                    <h3 class="booking-session-group__heading">
                        ${title}
                    </h3>
                ` : ""}

                <div
                    class="booking-sessions-grid${isBooked ? " is-booked-group" : ""}"
                    style="--session-grid-columns: ${gridColumns}"
                >
                    ${items.map(session => {
                        const originalIndex = sessions.indexOf(session);

                        const span = equalDurations
                            ? 1
                            : durationUnits[originalIndex];

                        return renderSessionCard(session, selectedSessionId, span);
                    }).join("")}
                </div>
            </div>
        `;
    };

    return `
        <div class="booking-sessions-list">
            ${renderGroup(availableSessions, "")}
            ${renderGroup(bookedSessions, "Booked sessions", true)}
        </div>
    `;
}
import {
    getSessionToken,
    apiRequest
} from "../../../../shared/js/auth.js";


const ACTIVE_BOOKING_STATUSES = ["PENDING", "CONFIRMED"];


function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}


function formatDate(dateString, options = {}) {
    if (!dateString) return "";

    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
        "en-IN",
        {
            weekday: options.weekday || undefined,
            day: "numeric",
            month: options.month || "long",
            year: options.year ? "numeric" : undefined
        }
    );
}


function formatTime(timeString) {
    if (!timeString) return "";

    const [hours, minutes] = timeString.split(":").map(Number);

    return new Date(2000, 0, 1, hours, minutes)
        .toLocaleTimeString("en-IN", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        });
}


function getStartTime(session) {
    return session.startTime || session.start_time || "";
}


function getEndTime(session) {
    return session.endTime || session.end_time || "";
}


function getSessionTitle(session) {
    return session.title || session.session_title || "Session";
}


function getTrainerName(session) {
    return session.trainerName ||
        session.trainer_name ||
        "Trainer not assigned";
}


function getBookingCustomerName(booking) {
    return booking.customerName ||
        booking.customer_name ||
        "Unknown customer";
}


function getBookingMobile(booking) {
    return booking.mobile ||
        booking.customer_mobile ||
        "";
}


function getBookingPlace(booking) {
    return booking.place ||
        booking.customer_place ||
        "";
}


function getBookingStatus(booking) {
    return String(booking.status || "UNKNOWN").toUpperCase();
}


function getBookingStatusLabel(status) {
    const labels = {
        PENDING: "Pending",
        CONFIRMED: "Confirmed"
    };

    return labels[status] || status.replaceAll("_", " ");
}


function getBookingStatusClass(status) {
    return String(status || "unknown")
        .toLowerCase()
        .replaceAll("_", "-");
}


function isActiveBooking(booking) {
    return ACTIVE_BOOKING_STATUSES.includes(
        getBookingStatus(booking)
    );
}


function renderEmptyState(message) {
    return `
        <div class="home-empty-state">
            <span>◷</span>
            <p>${escapeHtml(message)}</p>
        </div>
    `;
}


function renderSessionSummary(sessions) {
    const scheduled = sessions.length;

    const booked = sessions.filter(session =>
        session.booking && isActiveBooking(session.booking)
    ).length;

    const available = scheduled - booked;

    const percentage = scheduled > 0
        ? Math.round((booked / scheduled) * 100)
        : 0;

    return `
        <div class="home-session-summary">

            <div class="home-summary-stats">

                <div class="home-summary-stat">
                    <strong>${scheduled}</strong>
                    <span>Scheduled</span>
                </div>

                <div class="home-summary-stat">
                    <strong>${booked}</strong>
                    <span>Booked</span>
                </div>

                <div class="home-summary-stat">
                    <strong>${available}</strong>
                    <span>Available</span>
                </div>

            </div>

            <div class="home-occupancy">
                <div class="home-occupancy-track">
                    <div
                        class="home-occupancy-fill"
                        style="width: ${percentage}%">
                    </div>
                </div>

                <span>${percentage}% booked</span>
            </div>

        </div>
    `;
}


function renderCustomerDetails(booking) {
    if (!booking) {
        return `
            <div class="home-session-availability">
                <span class="home-availability-dot"></span>
                Available for booking
            </div>
        `;
    }

    const name = getBookingCustomerName(booking);
    const mobile = getBookingMobile(booking);
    const place = getBookingPlace(booking);
    const status = getBookingStatus(booking);

    if (!isActiveBooking(booking)) {
        return `
            <div class="home-session-availability">
                <span class="home-availability-dot"></span>
                Available for booking
            </div>
        `;
    }

    return `
        <div class="home-session-customer">

            <div class="home-customer-avatar">
                ${escapeHtml(name.charAt(0).toUpperCase())}
            </div>

            <div class="home-customer-details">

                <strong>${escapeHtml(name)}</strong>

                ${place
                    ? `<span>${escapeHtml(place)}</span>`
                    : ""}

                ${mobile
                    ? `
                        <a href="tel:${escapeHtml(mobile)}">
                            ${escapeHtml(mobile)}
                        </a>
                    `
                    : ""}

            </div>

            <span class="home-booking-status ${getBookingStatusClass(status)}">
                ${escapeHtml(getBookingStatusLabel(status))}
            </span>

        </div>
    `;
}


function renderSession(session) {
    const startTime = getStartTime(session);
    const endTime = getEndTime(session);

    return `
        <article class="home-session-row">

            <div class="home-session-time">
                <strong>${escapeHtml(formatTime(startTime))}</strong>
                <span>${escapeHtml(formatTime(endTime))}</span>
            </div>

            <div class="home-session-details">

                <div class="home-session-heading">
                    <strong>${escapeHtml(getSessionTitle(session))}</strong>
                    <span>${escapeHtml(getTrainerName(session))}</span>
                </div>

                ${renderCustomerDetails(session.booking || null)}

            </div>

        </article>
    `;
}


function renderDaySessions(container, dayData) {
    const sessions = Array.isArray(dayData.sessions)
        ? dayData.sessions
        : [];

    container.innerHTML = `
        ${renderSessionSummary(sessions)}

        <div class="home-session-list">
            ${sessions.length
                ? sessions.map(renderSession).join("")
                : renderEmptyState("No sessions are scheduled for this day.")}
        </div>
    `;
}


function renderUpcomingBooking(booking) {
    const name = getBookingCustomerName(booking);
    const mobile = getBookingMobile(booking);
    const place = getBookingPlace(booking);
    const status = getBookingStatus(booking);

    const date = booking.date || booking.session_date || "";
    const startTime = getStartTime(booking);
    const endTime = getEndTime(booking);

    return `
        <article class="home-upcoming-row">

            <div class="home-upcoming-date">
                <strong>${escapeHtml(formatDate(date, {
                    weekday: "short",
                    month: "short"
                }))}</strong>

                <span>
                    ${escapeHtml(formatTime(startTime))}
                    ${endTime
                        ? `– ${escapeHtml(formatTime(endTime))}`
                        : ""}
                </span>
            </div>

            <div class="home-upcoming-customer">

                <strong>${escapeHtml(name)}</strong>

                ${place
                    ? `<span>${escapeHtml(place)}</span>`
                    : ""}

                ${mobile
                    ? `
                        <a href="tel:${escapeHtml(mobile)}">
                            ${escapeHtml(mobile)}
                        </a>
                    `
                    : ""}

            </div>

            <div class="home-upcoming-session">
                <strong>${escapeHtml(
                    booking.session_title ||
                    booking.title ||
                    "Session"
                )}</strong>

                <span>${escapeHtml(
                    booking.trainer_name ||
                    booking.trainerName ||
                    "Trainer not assigned"
                )}</span>
            </div>

            <span class="home-booking-status ${getBookingStatusClass(status)}">
                ${escapeHtml(getBookingStatusLabel(status))}
            </span>

        </article>
    `;
}


function renderUpcomingBookings(container, bookings) {
    const activeBookings = (Array.isArray(bookings) ? bookings : [])
        .filter(isActiveBooking)
        .slice(0, 10);

    if (!activeBookings.length) {
        container.innerHTML = renderEmptyState(
            "There are no upcoming bookings."
        );
        return;
    }

    container.innerHTML = `
        <div class="home-upcoming-list">
            ${activeBookings.map(renderUpcomingBooking).join("")}
        </div>
    `;
}


async function loadHomeData() {
    const token = getSessionToken();

    if (!token) {
        throw new Error(
            "Your session has expired. Please sign in again."
        );
    }

    const response = await apiRequest({
        action: "getHomeDashboardData",
        token
    });

    if (!response || !response.success) {
        throw new Error(
            response?.error?.message ||
            response?.error ||
            "Unable to load dashboard information."
        );
    }

    return response.data || {};
}


function renderError(container, message) {
    container.innerHTML = `
        <div class="home-error-state">
            <p>${escapeHtml(message)}</p>
            <button type="button" data-home-retry>
                Try again
            </button>
        </div>
    `;
}


export function initHome(root) {
    if (!root) {
        console.error("Home root element was not found.");
        return;
    }

    const todayContent = root.querySelector("#home-today-content");
    const tomorrowContent = root.querySelector("#home-tomorrow-content");
    const upcomingContent = root.querySelector("#home-upcoming-content");

    const todayDateLabel = root.querySelector("#home-today-date");
    const tomorrowDateLabel = root.querySelector("#home-tomorrow-date");

    const today = new Date();
    const tomorrow = addDays(today, 1);

    const todayString = getLocalDateString(today);
    const tomorrowString = getLocalDateString(tomorrow);

    todayDateLabel.textContent = formatDate(todayString, {
        weekday: "long",
        year: true
    });

    tomorrowDateLabel.textContent = formatDate(tomorrowString, {
        weekday: "long",
        year: true
    });

    async function load() {
        todayContent.innerHTML = `
            <div class="home-loading">Loading today's sessions...</div>
        `;

        tomorrowContent.innerHTML = `
            <div class="home-loading">Loading tomorrow's sessions...</div>
        `;

        upcomingContent.innerHTML = `
            <div class="home-loading">Loading upcoming bookings...</div>
        `;

        try {
            const data = await loadHomeData();

            renderDaySessions(todayContent, data.today || {});
            renderDaySessions(tomorrowContent, data.tomorrow || {});

            renderUpcomingBookings(
                upcomingContent,
                data.upcomingBookings || []
            );

        } catch (error) {
            console.error("Unable to load Home data:", error);

            renderError(todayContent, error.message);
            renderError(tomorrowContent, error.message);
            renderError(upcomingContent, error.message);
        }
    }

    root.addEventListener("click", event => {
        if (!event.target.closest("[data-home-retry]")) {
            return;
        }

        load();
    });

    load();

    return {
        refresh: load
    };
}

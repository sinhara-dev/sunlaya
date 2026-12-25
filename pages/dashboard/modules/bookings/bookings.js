import {
    getSessionToken,
    apiRequest
} from "../../../../shared/js/auth.js";

import { initBookingCreate } from "./booking-create/booking-create.js";
import { initBookingReschedule } from "./booking-reschedule/booking-reschedule.js";

const state = {
    bookings: [],
    activeView: "upcoming",
    search: "",
    selectedDate: getLocalDateString(),
    availabilityByMonth: new Map(),
    availabilityRequests: new Map()
};

const MAX_BOOKING_DAYS = 60;
const CUSTOMER_HISTORY_KEY = "sunlaya_customer_history";
const MAX_CUSTOMER_HISTORY = 500;

function normalizeMobile(mobile) {
    return String(mobile || "").replace(/\D/g, "");
}

function updateCustomerHistory(bookings) {
    try {
        const stored = JSON.parse(
            localStorage.getItem(CUSTOMER_HISTORY_KEY) || "[]"
        );

        const customers = new Map();

        // Preserve existing history in case the API response is limited.
        if (Array.isArray(stored)) {
            stored.forEach(customer => {
                const phone = normalizeMobile(customer.mobile);

                if (phone && customer.name) {
                    customers.set(phone, {
                        name: customer.name,
                        mobile: customer.mobile,
                        place: customer.place || ""
                    });
                }
            });
        }

        // Fresh booking data takes precedence.
        bookings.forEach(booking => {
            const name = String(
                booking.customer_name ||
                booking.customerName ||
                ""
            ).trim();

            const mobile = String(
                booking.mobile ||
                booking.customer_mobile ||
                ""
            ).trim();

            const place = String(
                booking.place ||
                booking.customer_place ||
                booking.customerPlace ||
                ""
            ).trim();

            const phone = normalizeMobile(mobile);

            if (!name || !phone) return;

            customers.delete(phone);

            customers.set(phone, {
                name,
                mobile,
                place
            });
        });

        const history = Array.from(customers.values())
            .slice(-MAX_CUSTOMER_HISTORY);

        localStorage.setItem(
            CUSTOMER_HISTORY_KEY,
            JSON.stringify(history)
        );

    } catch (error) {
        console.warn("Unable to update customer history:", error);
    }
}

let root = null;

const elements = {};

let bookingCreate = null;
let bookingReschedule = null;

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED"];

function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function addDays(dateString, days) {
    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    date.setDate(date.getDate() + days);

    return getLocalDateString(date);
}

function getMonthKey(dateString) {
    return dateString.slice(0, 7);
}

function getMonthRange(dateString) {
    const [year, month] = dateString.split("-").map(Number);

    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);

    return {
        startDate: getLocalDateString(firstDay),
        endDate: getLocalDateString(lastDay)
    };
}

function getBookingSessionId(booking) {
    return String(
        booking.session_id ||
        booking.sessionId ||
        ""
    );
}

function getSessionValue(session, camelCase, snakeCase) {
    return session[camelCase] ?? session[snakeCase] ?? "";
}

async function getStaffCalendarAvailability(startDate, endDate) {
    const token = getSessionToken();

    if (!token) {
        throw new Error(
            "Your session has expired. Please sign in again."
        );
    }

    const response = await apiRequest({
        action: "getStaffCalendarAvailability",
        token,
        startDate,
        endDate
    });

    if (!response || !response.success) {
        throw new Error(
            response?.error?.message ||
            response?.error ||
            "Unable to load session availability."
        );
    }

    return Array.isArray(response.data?.days)
        ? response.data.days
        : [];
}

async function loadAvailabilityForMonth(dateString, forceRefresh = false) {
    const monthKey = getMonthKey(dateString);

    if (!forceRefresh && state.availabilityByMonth.has(monthKey)) {
        return state.availabilityByMonth.get(monthKey);
    }

    if (!forceRefresh && state.availabilityRequests.has(monthKey)) {
        return state.availabilityRequests.get(monthKey);
    }

    const { startDate, endDate } = getMonthRange(dateString);

    let request;

    request = getStaffCalendarAvailability(
        startDate,
        endDate
    ).then(days => {
        // Only the latest request for this month may update the cache.
        if (state.availabilityRequests.get(monthKey) === request) {
            state.availabilityByMonth.set(monthKey, days);
        }

        return days;
    }).finally(() => {
        // Don't accidentally remove a newer request.
        if (state.availabilityRequests.get(monthKey) === request) {
            state.availabilityRequests.delete(monthKey);
        }
    });

    state.availabilityRequests.set(monthKey, request);

    return request;
}

function getAvailabilityForDate(dateString) {
    const monthData = state.availabilityByMonth.get(
        getMonthKey(dateString)
    );

    if (!monthData) return null;

    return monthData.find(day => day.date === dateString) || {
        date: dateString,
        isClosed: false,
        sessions: []
    };
}

function invalidateAvailability(dateString) {
    if (dateString) {
        state.availabilityByMonth.delete(getMonthKey(dateString));
        return;
    }

    state.availabilityByMonth.clear();
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatDate(dateString) {
    if (!dateString) return "";

    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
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

function getBookingStatusLabel(status) {
    const labels = {
        PENDING: "Pending",
        CONFIRMED: "Confirmed",
        COMPLETED: "Completed",
        NO_SHOW: "No-show",
        CANCELLED: "Cancelled",
        REJECTED: "Rejected"
    };

    return labels[status] || status || "Unknown";
}

function getBookingStatusClass(status) {
    return String(status || "unknown").toLowerCase().replaceAll("_", "-");
}

function getBookingDate(booking) {
    return booking.date || booking.session_date || "";
}

function getBookingStartTime(booking) {
    return booking.start_time || booking.startTime || "";
}

function getBookingCustomerName(booking) {
    return booking.customer_name || booking.customerName || "Unknown customer";
}

function getBookingMobile(booking) {
    return booking.mobile || booking.customer_mobile || "";
}

function getBookingTitle(booking) {
    return booking.session_title || booking.title || "Session";
}

function getBookingTrainer(booking) {
    return booking.trainer_name || booking.trainerName || "Trainer not assigned";
}

function getFilteredBookings(bookings) {
    if (!state.search) return bookings;

    const query = state.search.toLowerCase();

    return bookings.filter(booking => {
        return [
            getBookingCustomerName(booking),
            getBookingMobile(booking),
            getBookingTitle(booking),
            getBookingTrainer(booking),
            booking.booking_id,
            booking.bookingId
        ].some(value => String(value || "").toLowerCase().includes(query));
    });
}

function sortBookings(bookings, descending = false) {
    return [...bookings].sort((a, b) => {
        const aKey = `${getBookingDate(a)} ${getBookingStartTime(a)}`;
        const bKey = `${getBookingDate(b)} ${getBookingStartTime(b)}`;

        return descending
            ? bKey.localeCompare(aKey)
            : aKey.localeCompare(bKey);
    });
}

async function getStaffBookings() {
    const token = getSessionToken();

    if (!token) {
        throw new Error(
            "Your session has expired. Please sign in again."
        );
    }

    const response = await apiRequest({
        action: "getStaffBookings",
        token
    });

    if (!response.success) {
        throw new Error(
            response.error?.message ||
            "Unable to load bookings."
        );
    }

    return Array.isArray(response.data)
        ? response.data
        : [];
}

function renderEmptyState(title, description, icon = "◷") {
    return `
        <div class="booking-list-empty">
            <span class="booking-empty-icon">${icon}</span>
            <strong>${escapeHtml(title)}</strong>
            <p>${escapeHtml(description)}</p>
        </div>
    `;
}

function renderBookingCard(booking) {
    const status = String(booking.status || "UNKNOWN").toUpperCase();
    const date = getBookingDate(booking);
    const mobile = getBookingMobile(booking);

    const bookingId = booking.booking_id || booking.bookingId || "";

    return `
        <article class="booking-card" data-booking-id="${escapeHtml(bookingId)}">

            <div class="booking-card-top">
                <span class="booking-status ${getBookingStatusClass(status)}">
                    ${escapeHtml(getBookingStatusLabel(status))}
                </span>

                ${bookingId
            ? `<span class="booking-reference">#${escapeHtml(bookingId)}</span>`
            : ""}
            </div>

            <div class="booking-customer">
                <div class="booking-customer-avatar">
                    ${escapeHtml(getBookingCustomerName(booking).charAt(0).toUpperCase())}
                </div>

                <div class="booking-customer-info">
                    <strong>${escapeHtml(getBookingCustomerName(booking))}</strong>
                                
                    ${booking.place || booking.customer_place || booking.customerPlace
            ? `<span class="booking-customer-place">
                                ${escapeHtml(
                booking.place ||
                booking.customer_place ||
                booking.customerPlace
            )}
                           </span>`
            : ""}
                            
                    ${mobile
            ? `<a
                                class="booking-phone-link"
                                href="tel:${escapeHtml(mobile)}"
                                aria-label="Call ${escapeHtml(getBookingCustomerName(booking))}"
                                title="Call customer"
                           >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2
                                        19.79 19.79 0 0 1-8.63-3.07
                                        19.5 19.5 0 0 1-6-6
                                        19.79 19.79 0 0 1-3.07-8.67
                                        A2 2 0 0 1 4.11 2h3
                                        a2 2 0 0 1 2 1.72
                                        c.12.96.36 1.9.7 2.8
                                        a2 2 0 0 1-.45 2.11L8.09 9.91
                                        a16 16 0 0 0 6 6l1.27-1.27
                                        a2 2 0 0 1 2.11-.45
                                        c.9.34 1.84.58 2.8.7
                                        A2 2 0 0 1 22 16.92z"/>
                                </svg>
                                <span>${escapeHtml(mobile)}</span>
                           </a>`
            : `<span class="booking-no-mobile">No mobile number</span>`}
                </div>

            </div>

            <div class="booking-session-info">
                <strong>${escapeHtml(getBookingTitle(booking))}</strong>

                <div class="booking-meta">
                    <span>◷ ${escapeHtml(formatDate(date))}</span>
                    <span>
                        ${escapeHtml(formatTime(getBookingStartTime(booking)))}
                        ${booking.end_time || booking.endTime
            ? `– ${escapeHtml(formatTime(booking.end_time || booking.endTime))}`
            : ""}
                    </span>
                </div>

                <div class="booking-trainer">
                    Trainer: ${escapeHtml(getBookingTrainer(booking))}
                </div>
            </div>

            ${booking.note || booking.customer_note
            ? `<p class="booking-customer-note">
                    ${escapeHtml(booking.note || booking.customer_note)}
                   </p>`
            : ""}

            <div class="booking-card-actions">
                ${status === "CONFIRMED" || status === "PENDING"
            ? `
                        <button
                            type="button"
                            class="booking-action-button reschedule"
                            data-booking-action="reschedule"
                            data-booking-id="${escapeHtml(bookingId)}">
                            Reschedule
                        </button>

                        <button
                            type="button"
                            class="booking-action-button cancel"
                            data-booking-action="cancel"
                            data-booking-id="${escapeHtml(bookingId)}">
                            Cancel
                        </button>
                    `
            : ""}
            </div>

        </article>
    `;
}

function renderBookingList(container, bookings, emptyTitle, emptyDescription) {
    if (!bookings.length) {
        container.innerHTML = renderEmptyState(
            emptyTitle,
            emptyDescription
        );
        return;
    }

    container.innerHTML = bookings
        .map(renderBookingCard)
        .join("");
}

function getBookingsForSelectedDate() {
    const date = state.selectedDate;

    const bookings = state.bookings.filter(booking => {
        const status = String(booking.status || "").toUpperCase();

        return getBookingDate(booking) === date &&
            ACTIVE_STATUSES.includes(status);
    });

    return sortBookings(
        getFilteredBookings(bookings)
    );
}

function renderSelectedDateBookings() {
    const bookings = getBookingsForSelectedDate();

    elements.selectedBookingsList.innerHTML = "";

    if (!bookings.length) {
        elements.selectedBookingsList.innerHTML = renderEmptyState(
            "No bookings for this date",
            state.search
                ? "Try a different customer name or mobile number."
                : "Bookings for this date will appear here."
        );

        return;
    }

    elements.selectedBookingsList.innerHTML = bookings
        .map(renderBookingCard)
        .join("");
}

function renderAvailabilitySessions() {
    const day = getAvailabilityForDate(state.selectedDate);

    if (!day) {
        elements.availableSessionsList.innerHTML = renderEmptyState(
            "Availability not loaded",
            "Please wait while session availability is loaded."
        );

        return;
    }

    const sessions = Array.isArray(day.sessions)
        ? day.sessions
        : [];

    if (!sessions.length) {
        elements.availableSessionsList.innerHTML = renderEmptyState(
            day.isClosed
                ? "This day is closed"
                : "No sessions scheduled",
            day.isClosed
                ? "Sessions are unavailable for this date."
                : "There are no sessions scheduled for this date."
        );

        return;
    }

    elements.availableSessionsList.innerHTML = sessions
        .map(session => {
            const sessionId = getSessionValue(
                session,
                "sessionId",
                "session_id"
            );

            const trainerId = getSessionValue(
                session,
                "trainerId",
                "trainer_id"
            );

            const trainerName = getSessionValue(
                session,
                "trainerName",
                "trainer_name"
            ) || "Trainer";

            const title = session.title || "Session";

            const startTime = getSessionValue(
                session,
                "startTime",
                "start_time"
            );

            const endTime = getSessionValue(
                session,
                "endTime",
                "end_time"
            );

            const isAvailable = session.canModify === true;

            const hasBooking =
                session.hasActiveBooking === true ||
                String(session.status || "").toUpperCase() === "BOOKED";

            const reason = session.reason || (
                hasBooking ? "Already booked" : "Unavailable"
            );

            return `
                <button
                    type="button"
                    class="availability-session-card ${isAvailable ? "is-available" : "is-unavailable"}"
                    data-availability-session="${escapeHtml(sessionId)}"
                    data-session-date="${escapeHtml(state.selectedDate)}"
                    data-trainer-id="${escapeHtml(trainerId)}"
                    ${isAvailable ? "" : "disabled"}
                >
                    <span class="availability-session-main">
                        <strong>${escapeHtml(title)}</strong>
                        <span>${escapeHtml(trainerName)}</span>
                    </span>

                    <span class="availability-session-time">
                        <strong>${escapeHtml(formatTime(startTime))}</strong>
                        <span>
                            ${escapeHtml(formatTime(endTime))}
                        </span>
                    </span>

                    <span class="availability-session-status">
                        ${isAvailable
                    ? "Available"
                    : escapeHtml(reason)}
                    </span>
                </button>
            `;
        })
        .join("");
}

function renderSelectedDate() {
    elements.selectedDateLabel.textContent = formatDate(
        state.selectedDate
    );

    renderSelectedDateBookings();
    renderAvailabilitySessions();
}

function renderBookings() {
    renderSelectedDateBookings();
}

function renderDateStrip() {
    const today = getLocalDateString();

    const dates = Array.from(
        { length: MAX_BOOKING_DAYS },
        (_, index) => addDays(today, index)
    );

    elements.dateStrip.innerHTML = dates.map(date => {
        const dateObject = new Date(`${date}T00:00:00`);

        const weekday = dateObject.toLocaleDateString("en-IN", {
            weekday: "short"
        });

        const dayNumber = dateObject.getDate();

        const month = dateObject.toLocaleDateString("en-IN", {
            month: "short"
        });

        const day = getAvailabilityForDate(date);

        const availableCount = day
            ? day.sessions.filter(session => session.canModify === true).length
            : null;

        const isSelected = date === state.selectedDate;

        return `
            <button
                type="button"
                class="booking-date-item ${isSelected ? "active" : ""}"
                data-booking-date="${date}"
                aria-pressed="${isSelected}"
            >
                <span class="booking-date-weekday">${weekday}</span>
                <strong class="booking-date-number">${dayNumber}</strong>
                <span class="booking-date-month">${month}</span>

                <span class="booking-date-indicator">
                    ${availableCount === null
                ? ""
                : availableCount > 0
                    ? `${availableCount} available`
                    : "No slots"}
                </span>
            </button>
        `;
    }).join("");

    // Keep the selected date centred in the horizontally scrollable strip.
    requestAnimationFrame(() => {
        const selected = elements.dateStrip.querySelector(
            `[data-booking-date="${state.selectedDate}"]`
        );

        if (!selected) return;

        elements.dateStrip.scrollTo({
            left: selected.offsetLeft -
                (elements.dateStrip.clientWidth / 2) +
                (selected.offsetWidth / 2),
            behavior: "smooth"
        });
    });
}

async function selectDate(dateString) {
    const today = getLocalDateString();
    const lastDate = addDays(today, MAX_BOOKING_DAYS - 1);

    if (dateString < today || dateString > lastDate) {
        return;
    }

    state.selectedDate = dateString;

    renderDateStrip();
    renderSelectedDate();

    const monthKey = getMonthKey(dateString);

    if (state.availabilityByMonth.has(monthKey)) {
        elements.availabilityLoading.hidden = true;
        return;
    }

    elements.availabilityLoading.hidden = false;

    try {
        await loadAvailabilityForMonth(dateString);

        // Ignore results if the user has selected another date.
        if (state.selectedDate !== dateString) return;

        renderDateStrip();
        renderAvailabilitySessions();

    } catch (error) {
        if (state.selectedDate !== dateString) return;

        console.error("Unable to load availability:", error);

        elements.availableSessionsList.innerHTML = renderEmptyState(
            "Unable to load availability",
            error.message || "Please try selecting this date again."
        );

    } finally {
        if (state.selectedDate === dateString) {
            elements.availabilityLoading.hidden = true;
        }
    }
}

async function refreshSelectedDateAvailability() {
    invalidateAvailability(state.selectedDate);

    elements.availabilityLoading.hidden = false;

    try {
        await loadAvailabilityForMonth(
            state.selectedDate,
            true
        );

        renderDateStrip();
        renderAvailabilitySessions();
    } catch (error) {
        console.error("Unable to refresh availability:", error);
    } finally {
        elements.availabilityLoading.hidden = true;
    }
}

function setActiveView(view) {
    if (!["upcoming", "available"].includes(view)) {
        return;
    }

    state.activeView = view;

    elements.upcomingView.hidden = view !== "upcoming";
    elements.availableView.hidden = view !== "available";

    elements.tabs.forEach(tab => {
        const isActive = tab.dataset.bookingView === view;

        tab.classList.toggle("active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
    });
}

async function handleCancelBooking(bookingId) {
    const confirmed = window.confirm(
        "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    const reason = window.prompt(
        "Cancellation reason (optional):"
    );

    if (reason === null) return;

    try {
        const token = getSessionToken();

        if (!token) {
            throw new Error(
                "Your session has expired. Please sign in again."
            );
        }

        const response = await apiRequest({
            action: "cancelBooking",
            token,
            bookingId,
            reason: reason.trim()
        });

        if (!response || !response.success) {
            throw new Error(
                response?.error?.message ||
                response?.error ||
                "Unable to cancel the booking."
            );
        }

        const booking = state.bookings.find(item =>
            String(item.booking_id || item.bookingId) === String(bookingId)
        );

        const affectedDate = booking ? getBookingDate(booking) : null;

        await loadBookings();

        if (
            affectedDate &&
            getMonthKey(affectedDate) === getMonthKey(state.selectedDate)
        ) {
            await refreshSelectedDateAvailability();
        } else {
            invalidateAvailability(affectedDate);
            renderDateStrip();
        }

        window.alert("Booking cancelled successfully.");

    } catch (error) {
        console.error("Unable to cancel booking:", error);

        window.alert(
            error.message || "Unable to cancel the booking."
        );
    }
}

async function handleBookingAction(event) {
    const { action, bookingId } = event.detail || {};

    if (!bookingId) return;

    if (action === "cancel") {
        await handleCancelBooking(bookingId);
        return;
    }

    if (action === "reschedule") {
        const booking = state.bookings.find(item =>
            String(item.booking_id || item.bookingId) ===
            String(bookingId)
        );

        if (!booking) {
            window.alert("Booking information could not be found.");
            return;
        }

        bookingReschedule.open(booking);
    }
}

function initializeElements() {
    elements.dateStrip = root.querySelector("#booking-date-strip");
    elements.selectedDateLabel = root.querySelector("#selected-date-label");

    elements.upcomingView = root.querySelector("#upcoming-bookings-view");
    elements.availableView = root.querySelector("#available-sessions-view");

    elements.selectedBookingsList = root.querySelector(
        "#selected-bookings-list"
    );

    elements.availableSessionsList = root.querySelector(
        "#available-sessions-list"
    );

    elements.availabilityLoading = root.querySelector(
        "#availability-loading"
    );

    elements.tabs = [
        ...root.querySelectorAll("[data-booking-view]")
    ];

    elements.search = root.querySelector("#booking-search");
    elements.newBookingButton = root.querySelector("#new-booking-button");
}

function initializeEvents() {
    elements.tabs.forEach(tab => {
        tab.addEventListener("click", () => {
            setActiveView(tab.dataset.bookingView);
        });
    });

    elements.search.addEventListener("input", event => {
        state.search = event.target.value.trim();
        renderSelectedDateBookings();
    });

    elements.newBookingButton.addEventListener("click", () => {
        bookingCreate.open();
    });

    elements.dateStrip.addEventListener("click", event => {
        const button = event.target.closest("[data-booking-date]");

        if (!button) return;

        selectDate(button.dataset.bookingDate);
    });

    root.addEventListener("click", event => {
        const bookingButton = event.target.closest(
            "[data-booking-action]"
        );

        if (bookingButton) {
            root.dispatchEvent(new CustomEvent("bookingaction", {
                bubbles: true,
                detail: {
                    action: bookingButton.dataset.bookingAction,
                    bookingId: bookingButton.dataset.bookingId
                }
            }));

            return;
        }

        const sessionButton = event.target.closest(
            "[data-availability-session]"
        );

        if (!sessionButton || sessionButton.disabled) return;

        const sessionDate = sessionButton.dataset.sessionDate;
        const sessionId = sessionButton.dataset.availabilitySession;

        const day = getAvailabilityForDate(sessionDate);

        const session = day?.sessions.find(item =>
            String(getSessionValue(item, "sessionId", "session_id")) ===
            String(sessionId)
        );

        if (!session) {
            window.alert("Session information could not be found. Please refresh availability.");
            return;
        }

        bookingCreate.open(session);
    });

    root.addEventListener("bookingaction", handleBookingAction);
}

function setBookings(bookings) {
    state.bookings = Array.isArray(bookings) ? bookings : [];

    updateCustomerHistory(state.bookings);

    renderBookings();
}

async function loadBookings() {
    try {
        const bookings = await getStaffBookings();
        setBookings(bookings);
    } catch (error) {
        console.error("Unable to load bookings:", error);
    }
}

export function initBookings(container) {
    if (!container) {
        console.error("Bookings root element was not found.");
        return;
    }

    root = container;

    initializeElements();

    initializeEvents();

    bookingCreate = initBookingCreate({
        root,
        onCreated: async () => {
            await loadBookings();
            await refreshSelectedDateAvailability();
        }
    });

    bookingReschedule = initBookingReschedule({
        root,
        onRescheduled: async () => {
            await loadBookings();

            // Rescheduling may affect two different months.
            invalidateAvailability();

            await refreshSelectedDateAvailability();
        }
    });

    renderDateStrip();
    setActiveView("upcoming");

    loadBookings();
    selectDate(state.selectedDate);

    return {
        setBookings(bookings) {
            state.bookings = Array.isArray(bookings) ? bookings : [];
            renderSelectedDateBookings();
        },

        refresh() {
            return Promise.all([
                loadBookings(),
                refreshSelectedDateAvailability()
            ]);
        },

        setView(view) {
            setActiveView(view);
        },

        destroy() {
            bookingCreate?.destroy();
            bookingReschedule?.destroy();

            bookingCreate = null;
            bookingReschedule = null;

            root.removeEventListener(
                "bookingaction",
                handleBookingAction
            );
        }
    };
}

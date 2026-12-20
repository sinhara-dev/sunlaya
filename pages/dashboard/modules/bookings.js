import {
    getSessionToken,
    apiRequest
} from "../../../shared/js/auth.js";

import { initBookingCreate } from "./booking-create.js";
import { initBookingReschedule } from "./booking-reschedule.js";

const state = {
    bookings: [],
    activeView: "active",
    search: "",
    showAllUpcoming: false
};

let root = null;

const elements = {};

let bookingReschedule = null;

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED"];

const HISTORY_STATUSES = [
    "COMPLETED",
    "NO_SHOW",
    "CANCELLED",
    "REJECTED"
];

function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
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

function getBookingGroups() {
    const today = getLocalDateString();

    const filtered = getFilteredBookings(state.bookings);

    const history = filtered.filter(booking => {
        const status = String(booking.status || "").toUpperCase();

        return HISTORY_STATUSES.includes(status) ||
            getBookingDate(booking) < today;
    });

    const active = filtered.filter(booking => {
        const status = String(booking.status || "").toUpperCase();

        return !HISTORY_STATUSES.includes(status) &&
            getBookingDate(booking) >= today;
    });

    return {
        today: sortBookings(
            active.filter(booking => getBookingDate(booking) === today)
        ),
        upcoming: sortBookings(
            active.filter(booking => getBookingDate(booking) > today)
        ),
        history: sortBookings(history, true)
    };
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

function renderSummary(groups) {
    const pending = state.bookings.filter(
        booking => String(booking.status).toUpperCase() === "PENDING"
    ).length;

    elements.summaryToday.textContent = groups.today.length;
    elements.summaryUpcoming.textContent =
        groups.today.length + groups.upcoming.length;
    elements.summaryPending.textContent = pending;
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

                    ${mobile
            ? `<a href="tel:${escapeHtml(mobile)}">${escapeHtml(mobile)}</a>`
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

function renderBookings() {
    const groups = getBookingGroups();

    renderSummary(groups);

    elements.todayCount.textContent =
        `${groups.today.length} ${groups.today.length === 1 ? "booking" : "bookings"}`;

    elements.upcomingCount.textContent =
        `${groups.upcoming.length} ${groups.upcoming.length === 1 ? "booking" : "bookings"}`;

    renderBookingList(
        elements.todayList,
        groups.today,
        state.search ? "No matching bookings" : "No bookings today",
        state.search
            ? "Try a different customer name or mobile number."
            : "Today's customer appointments will appear here."
    );

    const visibleUpcoming = state.showAllUpcoming
        ? groups.upcoming
        : groups.upcoming.slice(0, 4);

    renderBookingList(
        elements.upcomingList,
        visibleUpcoming,
        state.search ? "No matching bookings" : "No upcoming bookings",
        state.search
            ? "Try a different customer name or mobile number."
            : "Future appointments will appear here."
    );

    elements.viewAllUpcoming.hidden =
        groups.upcoming.length <= 4 || state.showAllUpcoming;

    renderBookingList(
        elements.historyList,
        groups.history,
        state.search ? "No matching bookings" : "No booking history",
        state.search
            ? "Try a different customer name or mobile number."
            : "Completed and cancelled bookings will appear here."
    );
}

function setActiveView(view) {
    state.activeView = view;

    elements.activeView.hidden = view !== "active";
    elements.historyView.hidden = view !== "history";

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

        await loadBookings();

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
    elements.summaryToday = root.querySelector("#summary-today");
    elements.summaryUpcoming = root.querySelector("#summary-upcoming");
    elements.summaryPending = root.querySelector("#summary-pending");

    elements.todayDateLabel = root.querySelector("#today-date-label");
    elements.todayCount = root.querySelector("#today-booking-count");
    elements.upcomingCount = root.querySelector("#upcoming-booking-count");

    elements.todayList = root.querySelector("#today-bookings-list");
    elements.upcomingList = root.querySelector("#upcoming-bookings-list");
    elements.historyList = root.querySelector("#booking-history-list");

    elements.activeView = root.querySelector("#active-bookings-view");
    elements.historyView = root.querySelector("#booking-history-view");

    elements.tabs = [...root.querySelectorAll("[data-booking-view]")];
    elements.search = root.querySelector("#booking-search");
    elements.viewAllUpcoming = root.querySelector("#view-all-upcoming");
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
        renderBookings();
    });

    elements.viewAllUpcoming.addEventListener("click", () => {
        state.showAllUpcoming = true;
        renderBookings();
    });

    elements.newBookingButton.addEventListener("click", () => {
        root.dispatchEvent(new CustomEvent("bookingcreate", {
            bubbles: true
        }));
    });

    root.addEventListener("click", event => {
        const button = event.target.closest("[data-booking-action]");

        if (!button) return;

        root.dispatchEvent(new CustomEvent("bookingaction", {
            bubbles: true,
            detail: {
                action: button.dataset.bookingAction,
                bookingId: button.dataset.bookingId
            }
        }));
    });

    root.addEventListener("bookingaction", handleBookingAction);
}

function setBookings(bookings) {
    state.bookings = Array.isArray(bookings) ? bookings : [];
    state.showAllUpcoming = false;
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

    elements.todayDateLabel.textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long"
        });

    initializeEvents();

    const bookingCreate = initBookingCreate({
        root,
        onCreated: async () => {
            await loadBookings();
        }
    });

    bookingReschedule = initBookingReschedule({
        root,
        onRescheduled: async () => {
            await loadBookings();
        }
    });

    loadBookings();

    return {
        setBookings(bookings) {
            state.bookings = Array.isArray(bookings) ? bookings : [];
            state.showAllUpcoming = false;
            renderBookings();
        },

        refresh() {
            return loadBookings();
        },

        setView(view) {
            setActiveView(view);
        },

        destroy() {
            bookingCreate.destroy();
            bookingReschedule?.destroy();
            bookingReschedule = null;

            root.removeEventListener("bookingaction", handleBookingAction);
        }
    };
}
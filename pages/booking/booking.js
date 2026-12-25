import { apiRequest } from "../../shared/js/auth.js";

const elements = {
    month: document.getElementById("calendar-month"),
    calendar: document.getElementById("calendar-grid"),
    previousMonth: document.getElementById("previous-month"),
    nextMonth: document.getElementById("next-month"),
    calendarMessage: document.getElementById("calendar-message"),

    sessionsSection: document.getElementById("sessions-section"),
    sessionsContent: document.getElementById("sessions-content"),

    formSection: document.getElementById("booking-form-section"),
    selectedSessionSummary: document.getElementById(
        "selected-session-summary"
    ),
    form: document.getElementById("booking-form"),
    formMessage: document.getElementById("booking-form-message"),
    submitButton: document.getElementById("booking-submit-button"),

    result: document.getElementById("booking-result"),

    bookingView: document.getElementById("booking-view"),
    myBookingsView: document.getElementById("my-bookings-view"),
    myBookingsContent: document.getElementById("my-bookings-content"),
    myBookingsLink: document.getElementById("my-bookings-link"),
    backToBookingButton: document.getElementById("back-to-booking"),
    menuToggle: document.getElementById("menu-toggle"),
    topBackToBookingButton: document.getElementById(
        "my-bookings-top-back"
    ),
};

const state = {
    currentMonth: new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        1
    ),

    selectedDate: null,
    selectedSession: null,
    availability: new Map(),
    loadingMonth: false,
    submitting: false,
    sessions: []
};

/* ------------------------------------------------------------------
 * Initialization
 * ------------------------------------------------------------------ */

async function initializeBookingPage() {
    elements.previousMonth.addEventListener(
        "click",
        () => changeMonth(-1)
    );

    elements.nextMonth.addEventListener(
        "click",
        () => changeMonth(1)
    );

    elements.calendar.addEventListener(
        "click",
        handleCalendarClick
    );

    elements.sessionsContent.addEventListener(
        "click",
        handleSessionClick
    );

    elements.form.addEventListener(
        "submit",
        handleBookingSubmit
    );

    elements.myBookingsLink.addEventListener(
        "click",
        showMyBookingsView
    );

    elements.topBackToBookingButton.addEventListener(
        "click",
        showBookingView
    );

    elements.backToBookingButton.addEventListener(
        "click",
        showBookingView
    );

    elements.myBookingsContent.addEventListener(
        "click",
        handleMyBookingsClick
    );

    prefillCustomerDetails();

    await loadCalendarMonth();

    // Start with no date or session selected.
    state.selectedDate = null;
    state.selectedSession = null;
    state.sessions = [];
    
    elements.sessionsContent.innerHTML = `
        <div class="booking-empty-state">
            Select a date from the calendar to explore available sessions.
        </div>
    `;
}

/* ------------------------------------------------------------------
 * Customer details and local bookings
 * ------------------------------------------------------------------ */

const CUSTOMER_STORAGE_KEY = "sunlaya_customer_details";
const BOOKINGS_STORAGE_KEY = "sunlaya_my_bookings";

function saveCustomerDetails(details) {
    try {
        localStorage.setItem(
            CUSTOMER_STORAGE_KEY,
            JSON.stringify(details)
        );
    } catch (error) {
        console.warn("Unable to save customer details:", error);
    }
}

function getCustomerDetails() {
    try {
        return JSON.parse(
            localStorage.getItem(CUSTOMER_STORAGE_KEY) || "null"
        );
    } catch (error) {
        console.warn("Unable to read customer details:", error);
        return null;
    }
}

function prefillCustomerDetails() {
    const details = getCustomerDetails();

    if (!details) return;

    elements.form.elements.customerName.value = details.name || "";
    elements.form.elements.mobile.value = details.mobile || "";
    elements.form.elements.place.value = details.place || "";
}

function getLocalBookings() {
    try {
        const bookings = JSON.parse(
            localStorage.getItem(BOOKINGS_STORAGE_KEY) || "[]"
        );

        return Array.isArray(bookings) ? bookings : [];

    } catch (error) {
        console.warn("Unable to read local bookings:", error);
        return [];
    }
}

function saveLocalBooking(booking) {
    try {
        const bookings = getLocalBookings();

        if (bookings.some(
            item => item.bookingId === booking.bookingId
        )) {
            return;
        }

        bookings.push(booking);

        localStorage.setItem(
            BOOKINGS_STORAGE_KEY,
            JSON.stringify(bookings)
        );

    } catch (error) {
        console.warn("Unable to save local booking:", error);
    }
}

function updateLocalBookingStatus(bookingId, status) {
    try {
        const bookings = getLocalBookings();

        const updatedBookings = bookings.map(booking => {
            if (String(booking.bookingId) !== String(bookingId)) {
                return booking;
            }

            return {
                ...booking,
                status,
                cancelledAt: new Date().toISOString()
            };
        });

        localStorage.setItem(
            BOOKINGS_STORAGE_KEY,
            JSON.stringify(updatedBookings)
        );

    } catch (error) {
        console.warn("Unable to update local booking:", error);
    }
}


async function handleMyBookingsClick(event) {
    const button = event.target.closest("[data-cancel-booking]");

    if (!button) return;

    const bookingId = button.dataset.cancelBooking;

    const booking = getLocalBookings().find(
        item => String(item.bookingId) === String(bookingId)
    );

    if (!booking) {
        alert("Booking details could not be found.");
        return;
    }

    if (!booking.mobile) {
        alert("The mobile number for this booking is missing.");
        return;
    }

    const confirmed = window.confirm(
        "Are you sure you want to cancel this session? This action cannot be undone."
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Cancelling...";

    try {
        const response = await apiRequest({
            action: "cancelCustomerBooking",
            bookingId: booking.bookingId,
            mobile: booking.mobile
        });

        if (!response.success) {
            throw new Error(
                response.error?.message ||
                "Unable to cancel this booking."
            );
        }

        updateLocalBookingStatus(
            booking.bookingId,
            "CANCELLED"
        );

        renderMyBookings();
        loadCalendarMonth();
        

    } catch (error) {
        console.error("Booking cancellation failed:", error);

        alert(
            error.message ||
            "Unable to cancel this booking. Please try again."
        );

        button.disabled = false;
        button.textContent = "Cancel Booking";
    }
}


/* ------------------------------------------------------------------
 * Page views
 * ------------------------------------------------------------------ */

function showMyBookingsView(event) {
    event?.preventDefault();

    elements.bookingView.hidden = true;
    elements.myBookingsView.hidden = false;

    if (elements.menuToggle) {
        elements.menuToggle.checked = false;
    }

    renderMyBookings();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

function showBookingView() {
    elements.myBookingsView.hidden = true;
    elements.bookingView.hidden = false;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

/* ------------------------------------------------------------------
 * My Bookings
 * ------------------------------------------------------------------ */

function renderMyBookings() {
    const bookings = getLocalBookings();

    const today = getLocalDateString(new Date());

    const upcoming = bookings
        .filter(booking => booking.date >= today)
        .sort((a, b) => {
            const dateComparison = a.date.localeCompare(b.date);

            if (dateComparison !== 0) {
                return dateComparison;
            }

            return a.startTime.localeCompare(b.startTime);
        });

    const past = bookings
        .filter(booking => booking.date < today)
        .sort((a, b) => {
            return b.date.localeCompare(a.date);
        });

    elements.myBookingsContent.innerHTML = `
        <section class="my-bookings-group">

            <div class="my-bookings-section-heading">
                <h2>Upcoming Sessions</h2>
                <span>${upcoming.length}</span>
            </div>

            ${upcoming.length
            ? upcoming.map(renderBookingCard).join("")
            : `
                        <div class="booking-empty-state">
                            You don't have any upcoming bookings.
                        </div>
                    `
        }

        </section>

        <section class="my-bookings-group">

            <div class="my-bookings-section-heading">
                <h2>Past Sessions</h2>
                <span>${past.length}</span>
            </div>

            ${past.length
            ? past.map(renderBookingCard).join("")
            : `
                        <div class="booking-empty-state">
                            Your previous bookings will appear here.
                        </div>
                    `
        }

        </section>
    `;
}

function renderBookingCard(booking) {
    const status = String(
        booking.status || "PENDING"
    ).toUpperCase();

    const statusLabels = {
        CONFIRMED: "Confirmed",
        PENDING: "Pending approval",
        CANCELLED: "Cancelled",
        REJECTED: "Rejected"
    };

    const statusClass = {
        CONFIRMED: "confirmed",
        PENDING: "pending",
        CANCELLED: "cancelled",
        REJECTED: "cancelled"
    };

    const statusLabel = statusLabels[status] || status;
    const statusStyle = statusClass[status] || "unknown";

    const today = getLocalDateString(new Date());

    const canCancel =
        booking.date >= today &&
        ["PENDING", "CONFIRMED"].includes(status);

    return `
        <article class="my-booking-card">

            <div class="my-booking-card-header">

                <div>
                    <h3>${escapeHtml(booking.title || "Training Session")}</h3>

                    <span class="my-booking-date">
                        ${escapeHtml(formatDate(booking.date))}
                    </span>
                </div>

                <span class="my-booking-status ${statusStyle}">
                    ${escapeHtml(statusLabel)}
                </span>

            </div>

            <div class="my-booking-details">

                <div>
                    <span class="detail-label">Time</span>
                    <strong>
                        ${escapeHtml(formatTime(booking.startTime))}
                        – ${escapeHtml(formatTime(booking.endTime))}
                    </strong>
                </div>

                ${booking.trainerName
                    ? `
                        <div>
                            <span class="detail-label">Trainer</span>
                            <strong>${escapeHtml(booking.trainerName)}</strong>
                        </div>
                    `
                    : ""
                }

            </div>

            <div class="my-booking-reference">
                Booking reference:
                <strong>${escapeHtml(booking.bookingId)}</strong>
            </div>

            ${canCancel
                ? `
                    <button
                        type="button"
                        class="cancel-booking-button"
                        data-cancel-booking="${escapeHtml(booking.bookingId)}">
                        Cancel Booking
                    </button>
                `
                : ""
            }

        </article>
    `;
}


/* ------------------------------------------------------------------
 * Calendar
 * ------------------------------------------------------------------ */

async function loadCalendarMonth() {
    state.selectedSession = null;
    state.selectedDate = null;

    showCalendarLoading();

    const year = state.currentMonth.getFullYear();
    const month = state.currentMonth.getMonth();

    const firstDate = new Date(year, month, 1);
    const lastDate = new Date(year, month + 1, 0);

    const startDate = getLocalDateString(firstDate);
    const endDate = getLocalDateString(lastDate);

    state.loadingMonth = true;
    elements.calendarMessage.textContent = "Loading availability...";
    updateMonthNavigation();

    try {
        const response = await apiRequest({
            action: "getCalendarAvailability",
            startDate,
            endDate
        });

        if (!response.success) {
            throw new Error(
                response.error?.message ||
                "Unable to load calendar availability."
            );
        }

        state.availability = new Map(
            response.data.days.map(day => [day.date, day])
        );

        elements.calendarMessage.textContent = "";

    } catch (error) {
        console.error("Calendar loading failed:", error);

        state.availability = new Map();

        elements.calendarMessage.textContent =
            "Unable to load availability. Please try again.";

    } finally {
        state.loadingMonth = false;
        updateMonthNavigation();
        renderCalendar();
    }
}


function renderCalendar() {
    const year = state.currentMonth.getFullYear();
    const month = state.currentMonth.getMonth();

    elements.month.textContent =
        state.currentMonth.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric"
        });

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const today = getLocalDateString(new Date());

    let html = "";

    // Empty cells before the first day of the month.
    for (let i = 0; i < firstWeekday; i++) {
        html += `<span class="calendar-day empty" aria-hidden="true"></span>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = getLocalDateString(
            new Date(year, month, day)
        );

        const availability = state.availability.get(date);

        const isSelected = state.selectedDate === date;
        const isToday = today === date;
        const isPast = date < today;

        const classes = [
            "calendar-day",
            isSelected ? "selected" : "",
            isToday ? "today" : "",
            isPast ? "past" : ""
        ].filter(Boolean).join(" ");

        let dotClass = "";

        if (availability?.status === "AVAILABLE") {
            dotClass = "available";
        } else if (availability?.status === "FULL") {
            dotClass = "full";
        }

        const accessibleStatus = getAvailabilityLabel(availability);

        html += `
            <button
                type="button"
                class="${classes}"
                data-date="${date}"
                aria-label="${date}: ${accessibleStatus}"
                aria-pressed="${isSelected}">

                <span>${day}</span>

                <i class="availability-dot ${dotClass}"></i>
            </button>
        `;
    }

    elements.calendar.innerHTML = html;

    updateMonthNavigation();
}

function showCalendarLoading() {
    elements.calendar.innerHTML = `
        <span class="calendar-day empty" aria-hidden="true"></span>
        <span class="calendar-day empty" aria-hidden="true"></span>
        <span class="calendar-day empty" aria-hidden="true"></span>    
        <div class="calendar-loading">
            <span class="calendar-spinner"></span>
            <p>Loading...</p>
        </div>
    `;
}

function getAvailabilityLabel(availability) {
    if (!availability) return "Availability unknown";

    switch (availability.status) {
        case "AVAILABLE":
            return `${availability.availableSessions} sessions available`;

        case "FULL":
            return "Fully booked";

        case "PAST":
            return "Past date";

        default:
            return "No sessions";
    }
}


function updateMonthNavigation() {
    const today = new Date();
    const currentMonth = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
    );

    const displayedMonth = new Date(
        state.currentMonth.getFullYear(),
        state.currentMonth.getMonth(),
        1
    );

    elements.previousMonth.disabled =
        state.loadingMonth ||
        displayedMonth <= currentMonth;

    elements.nextMonth.disabled = state.loadingMonth;
}


async function changeMonth(offset) {
    if (state.loadingMonth) return;

    state.currentMonth = new Date(
        state.currentMonth.getFullYear(),
        state.currentMonth.getMonth() + offset,
        1
    );

    state.selectedDate = null;
    state.selectedSession = null;

    elements.formSection.hidden = true;
    elements.result.hidden = true;

    elements.sessionsContent.innerHTML = `
        <div class="booking-empty-state">
            Select a date from the calendar to explore sessions.
        </div>
    `;

    await loadCalendarMonth();
}


async function handleCalendarClick(event) {
    const button = event.target.closest("[data-date]");

    if (!button) return;

    const date = button.dataset.date;

    state.selectedDate = date;
    state.selectedSession = null;

    elements.formSection.hidden = true;
    elements.result.hidden = true;
    elements.formMessage.textContent = "";

    renderCalendar();

    await loadSessionsForSelectedDate();
}


/* ------------------------------------------------------------------
 * Session list
 * ------------------------------------------------------------------ */

async function loadSessionsForSelectedDate() {
    const date = state.selectedDate;

    if (!date) return;

    const today = getLocalDateString(new Date());

    if (date < today) {
        showSessionMessage("Past dates cannot be booked.");
        return;
    }

    const availability = state.availability.get(date);

    if (!availability) {
        showSessionMessage(
            "Availability for this date is not loaded. Please try again."
        );
        return;
    }

    if (availability.status === "NONE") {
        showSessionMessage(
            "There are no sessions scheduled for this date."
        );
        return;
    }

    const sessions = availability.sessions || [];

    if (sessions.length === 0) {
        showSessionMessage(
            "There are currently no sessions for this date."
        );
        return;
    }

    renderSessions(sessions);
}


function renderSessions(sessions) {
    state.sessions = sessions;

    const dateLabel = formatDate(state.selectedDate);

    let html = `
        <div class="booking-session-list">
    `;

    sessions.forEach(session => {
        const isBooked = session.isBooked === true;

        const hasConflict = !isBooked &&
            hasTrainerBookingConflict(session, sessions);

        const isUnavailable = isBooked || hasConflict;

        const isSelected =
            String(state.selectedSession?.sessionId || "") ===
            String(session.sessionId);

        const classes = [
            "booking-session-card",
            isUnavailable ? "booked" : "available",
            isSelected ? "selected" : ""
        ].filter(Boolean).join(" ");

        const unavailableLabel = isBooked
            ? "Already booked"
            : "Trainer has another booked session during this time";

        html += `
            <button
                type="button"
                class="${classes}"
                data-session-id="${escapeHtml(session.sessionId)}"
                ${isUnavailable ? "disabled" : ""}
                aria-pressed="${isSelected}"
                ${isUnavailable
                    ? `aria-label="${unavailableLabel}"`
                    : ""}
            >
                <span class="booking-session-card-top">
                    <span class="booking-session-title">
                        ${escapeHtml(session.title || "Session")}
                    </span>

                    <span class="booking-session-cost">
                        ₹${Number(session.cost || 0).toLocaleString("en-IN")}
                    </span>
                </span>

                <span class="booking-session-card-middle">
                    <span class="booking-session-time">
                        ${formatTime(session.startTime)}
                        <span class="time-separator">–</span>
                        ${formatTime(session.endTime)}
                    </span>
                </span>

                <span class="booking-session-trainer">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                        <circle cx="12" cy="7" r="4"/>
                    </svg>

                    ${escapeHtml(session.trainerName || "Trainer")}
                </span>
            </button>
        `;
    });

    html += `</div>`;

    elements.sessionsContent.innerHTML = `
        <p class="booking-session-date">
            ${escapeHtml(dateLabel)}
        </p>
        ${html}
    `;
}


function showSessionMessage(message) {
    elements.sessionsContent.innerHTML = `
        <div class="booking-empty-state">
            ${escapeHtml(message)}
        </div>
    `;
}


/* ------------------------------------------------------------------
 * Session selection and customer form
 * ------------------------------------------------------------------ */

function handleSessionClick(event) {
    const button = event.target.closest("[data-session-id]");

    if (!button) return;

    const sessionId = button.dataset.sessionId;

    const session = state.sessions.find(
        item => String(item.sessionId) === String(sessionId)
    );

    if (!session) return;

    state.selectedSession = session;

    document.querySelectorAll(".booking-session-card").forEach(card => {
        card.classList.toggle(
            "selected",
            card.dataset.sessionId === String(sessionId)
        );
    });

    renderSelectedSessionSummary();

    elements.formSection.hidden = false;
    elements.formMessage.textContent = "";
    elements.result.hidden = true;

    elements.formSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


function renderSelectedSessionSummary() {
    const session = state.selectedSession;

    if (!session) return;

    elements.selectedSessionSummary.innerHTML = `
        <div class="booking-selected-summary">
            <strong>${escapeHtml(session.title)}</strong>

            <p>
                ${formatDate(session.date)}
                · ${formatTime(session.startTime)}
                – ${formatTime(session.endTime)}
                <br>
                Trainer: ${escapeHtml(session.trainerName)}
                <br>
                ${session.bookingMode === "INSTANT"
            ? "Booking will be confirmed immediately."
            : "Booking will be confirmed after staff approval."
        }
            </p>
        </div>
    `;
}


/* ------------------------------------------------------------------
 * Booking submission
 * ------------------------------------------------------------------ */

async function handleBookingSubmit(event) {
    event.preventDefault();

    if (state.submitting || !state.selectedSession) {
        return;
    }

    const formData = new FormData(elements.form);

    const details = {
        sessionId: state.selectedSession.sessionId,
        date: state.selectedDate,
        customerName: String(
            formData.get("customerName") || ""
        ).trim(),
        mobile: String(
            formData.get("mobile") || ""
        ).trim(),
        place: String(
            formData.get("place") || ""
        ).trim()
    };

    state.submitting = true;
    elements.submitButton.disabled = true;
    elements.submitButton.textContent = "Submitting...";
    elements.formMessage.textContent = "";

    try {
        const response = await apiRequest({
            action: "createBooking",
            ...details
        });

        if (!response.success) {
            throw new Error(
                response.error?.message || "Booking failed."
            );
        }

        const booking = response.data;

        const selectedSession = state.selectedSession;

        // Remember customer details.
        saveCustomerDetails({
            name: details.customerName,
            mobile: details.mobile,
            place: details.place
        });

        // Remember the confirmed or pending booking.
        saveLocalBooking({
            bookingId: booking.bookingId,
            sessionId: booking.sessionId || details.sessionId,

            date: details.date,
            title: selectedSession.title,
            startTime: selectedSession.startTime,
            endTime: selectedSession.endTime,
            trainerName: selectedSession.trainerName,

            customerName: details.customerName,
            mobile: details.mobile,
            place: details.place,

            status: booking.status,
            bookedAt: new Date().toISOString()
        });

        showBookingResult(booking);

        elements.formSection.hidden = true;
        elements.form.reset();

        prefillCustomerDetails();

        // Clear the previous date and session selection.
        state.selectedDate = null;
        state.selectedSession = null;
        state.sessions = [];
            
        elements.selectedSessionSummary.innerHTML = "";
            
        elements.sessionsContent.innerHTML = `
            <div class="booking-empty-state">
                Your booking was submitted successfully.
                Select another date to explore available sessions.
            </div>
        `;
            
        // Refresh calendar availability and remove the selected date highlight.
        await refreshSelectedMonth();

    } catch (error) {
        console.error("Booking submission failed:", error);

        elements.formMessage.textContent =
            error.message || "Unable to complete your booking.";

    } finally {
        state.submitting = false;
        elements.submitButton.disabled = false;
        elements.submitButton.textContent = "Confirm Booking";
    }
}


function showBookingResult(booking) {
    const confirmed = booking.status === "CONFIRMED";

    elements.result.innerHTML = `
        <h2>
            ${confirmed ? "Booking Confirmed" : "Request Submitted"}
        </h2>

        <p>
            ${confirmed
            ? "Your session has been successfully booked."
            : "Your booking request has been received. Our team will review and confirm it."
        }
        </p>

        <p style="margin-top: 12px;">
            Booking reference:
            <strong>${escapeHtml(booking.bookingId)}</strong>
        </p>
    `;

    elements.result.hidden = false;

    elements.result.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


/* ------------------------------------------------------------------
 * Refresh and formatting helpers
 * ------------------------------------------------------------------ */

async function refreshSelectedMonth() {
    await loadCalendarMonth();
    renderCalendar();
}

function timeToMinutes(time) {
    const match = String(time).trim().match(/^(\d{1,2}):(\d{2})$/);

    if (!match) {
        throw new Error(`Invalid session time: ${time}`);
    }

    return Number(match[1]) * 60 + Number(match[2]);
}

function hasTrainerBookingConflict(session, sessions) {

    const requestedStart = timeToMinutes(session.startTime);
    const requestedEnd = timeToMinutes(session.endTime);

    return sessions.some(existing => {

        // Ignore the same session.
        if (
            String(existing.sessionId) ===
            String(session.sessionId)
        ) {
            return false;
        }

        // Only sessions with active bookings create conflicts.
        if (existing.hasActiveBooking !== true) {
            return false;
        }

        // Trainer must be the same.
        if (
            String(existing.trainerId) !==
            String(session.trainerId)
        ) {
            return false;
        }

        // Date must be the same.
        if (existing.date !== session.date) {
            return false;
        }

        const existingStart = timeToMinutes(existing.startTime);
        const existingEnd = timeToMinutes(existing.endTime);

        return (
            requestedStart < existingEnd &&
            requestedEnd > existingStart
        );
    });
}

function getLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function formatDate(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
        "en-IN",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}


function formatTime(timeString) {
    const [hours, minutes] = timeString.split(":").map(Number);

    return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(
        "en-IN",
        {
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        }
    );
}


function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


initializeBookingPage();

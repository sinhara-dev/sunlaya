import { apiRequest } from "../../../shared/js/auth.js";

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

    result: document.getElementById("booking-result")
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

    await loadCalendarMonth();

    const today = getLocalDateString(new Date());

    state.selectedDate = today;

    renderCalendar();
    await loadSessionsForSelectedDate();
}


/* ------------------------------------------------------------------
 * Calendar
 * ------------------------------------------------------------------ */

async function loadCalendarMonth() {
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

    if (availability?.status === "NONE") {
        showSessionMessage("There are no sessions scheduled for this date.");
        return;
    }

    if (availability?.status === "FULL") {
        showSessionMessage("All sessions for this date are fully booked.");
        return;
    }

    elements.sessionsContent.innerHTML = `
        <div class="booking-empty-state">
            Loading available sessions...
        </div>
    `;

    try {
        const response = await apiRequest({
            action: "getAvailableSessions",
            date
        });

        if (!response.success) {
            throw new Error(
                response.error?.message ||
                "Unable to load sessions."
            );
        }

        const sessions = response.data;

        if (!sessions || sessions.length === 0) {
            showSessionMessage(
                "There are currently no available sessions for this date."
            );
            return;
        }

        renderSessions(sessions);

    } catch (error) {
        console.error("Session loading failed:", error);

        showSessionMessage(
            error.message || "Unable to load sessions. Please try again."
        );
    }
}

function renderSessions(sessions) {
    state.sessions = sessions;

    const dateLabel = formatDate(state.selectedDate);

    let html = `
        <div class="booking-session-list">
    `;

    sessions.forEach(session => {
        // Adjust this condition to match the actual API response.
        const isBooked = session.isBooked === true;

        const isSelected =
            state.selectedSessionId === session.sessionId;

        const classes = [
            "booking-session-card",
            isBooked ? "booked" : "available",
            isSelected ? "selected" : ""
        ].filter(Boolean).join(" ");

        html += `
            <button
                type="button"
                class="${classes}"
                data-session-id="${escapeHtml(session.sessionId)}"
                ${isBooked ? "disabled" : ""}
                aria-pressed="${isSelected}"
                ${isBooked ? 'aria-label="Already booked"' : ""}
            >
                <span class="booking-session-time">
                    ${formatTime(session.startTime)}
                    <span class="time-separator">–</span>
                    ${formatTime(session.endTime)}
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

// function renderSessions(sessions) {
//     state.sessions = sessions;
//     const dateLabel = formatDate(state.selectedDate);

//     let html = `
//         <div class="booking-session-list">
//     `;

//     sessions.forEach(session => {
//         const bookingModeLabel =
//             session.bookingMode === "INSTANT"
//                 ? "Instant confirmation"
//                 : "Requires approval";

//         html += `
//             <button
//                 type="button"
//                 class="booking-session-card"
//                 data-session-id="${escapeHtml(session.sessionId)}">

//                 <span class="booking-session-info">

//                     <span class="booking-session-title">
//                         ${escapeHtml(session.title)}
//                     </span>

//                     <span class="booking-session-meta">
//                         ${formatTime(session.startTime)}
//                         – ${formatTime(session.endTime)}
//                         <br>
//                         Trainer: ${escapeHtml(session.trainerName)}
//                     </span>

//                     <span class="booking-mode-label">
//                         ${bookingModeLabel}
//                     </span>

//                 </span>

//                 <span class="booking-session-arrow" aria-hidden="true">
//                     →
//                 </span>

//             </button>
//         `;
//     });

//     html += `</div>`;

//     elements.sessionsContent.innerHTML = `
//         <p class="booking-session-meta" style="margin-bottom: 14px;">
//             ${escapeHtml(dateLabel)}
//         </p>
//         ${html}
//     `;
// }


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
                ${
                    session.bookingMode === "INSTANT"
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

        showBookingResult(booking);

        elements.formSection.hidden = true;
        elements.form.reset();

        state.selectedSession = null;

        await refreshSelectedMonth();

        // Refresh the session list after the booking is completed.
        await loadSessionsForSelectedDate();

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
            ${
                confirmed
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

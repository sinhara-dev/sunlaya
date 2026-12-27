import {
    getWeeklyTimetable
} from "../../../../../domain/timetable/timetable-service.js";

import {
    getUpcomingOverrides
} from "../../../../../domain/override/override-service.js";

import {
    getBookingsForDate,
    isActiveBooking
} from "../../../../../domain/booking/booking-service.js";

const WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
];

const OVERRIDE_TYPES = {
    CUSTOM: "CUSTOM",
    CLOSED: "CLOSED",
    REOPENED: "REOPENED"
};

function getLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getTodayDateString() {
    return getLocalDateString(new Date());
}

function getWeekday(date) {
    const day = date.getDay();

    return WEEKDAYS[(day + 6) % 7].toLowerCase();
}

function getDateFromString(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day);
}

function getMonthStart(year, month) {
    return new Date(year, month, 1);
}

function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

function getOverrideMap(overrides) {
    return new Map(
        overrides.map(override => [
            override.date,
            override
        ])
    );
}

function getSessionsForDate(date, weeklyTimetable, overrideMap) {
    const override = overrideMap.get(date);

    if (override) {
        if (override.type === OVERRIDE_TYPES.CLOSED) {
            return [];
        }

        if (
            override.type === OVERRIDE_TYPES.CUSTOM ||
            override.type === OVERRIDE_TYPES.REOPENED
        ) {
            return override.sessions ?? [];
        }

        throw new Error(
            `Unsupported override type for ${date}: ${override.type}`
        );
    }

    const weekday = getWeekday(getDateFromString(date));

    return weeklyTimetable[weekday] ?? [];
}

function isSessionBooked(session, bookings) {
    return bookings.some(booking => {
        return (
            isActiveBooking(booking) &&
            booking.trainerId === session.trainerId &&
            booking.startTime === session.startTime &&
            booking.endTime === session.endTime
        );
    });
}

function getDateAvailability(sessions, bookings) {
    if (sessions.length === 0) {
        return "NONE";
    }

    const availableSessions = sessions.filter(
        session => !isSessionBooked(session, bookings)
    );

    return availableSessions.length > 0
        ? "AVAILABLE"
        : "FULL";
}

function getCalendarDateData(
    date,
    weeklyTimetable,
    overrideMap,
    bookings
) {
    const sessions = getSessionsForDate(
        date,
        weeklyTimetable,
        overrideMap
    );

    return {
        date,
        sessions,
        bookings,
        availability: getDateAvailability(sessions, bookings)
    };
}

function renderWeekdays() {
    return WEEKDAYS.map(day => `
        <div class="booking-calendar-weekday">
            ${day.slice(0, 3)}
        </div>
    `).join("");
}

function renderCalendarDay(day, dateData, today) {
    const date = dateData.date;
    const isPast = date < today;
    const isToday = date === today;

    const availability = dateData.availability;

    const classes = [
        "booking-calendar-day",
        `booking-calendar-day--${availability.toLowerCase()}`,
        isToday ? "booking-calendar-day--today" : "",
        isPast ? "booking-calendar-day--past" : ""
    ].filter(Boolean).join(" ");

    const availabilityLabel = {
        AVAILABLE: "Available sessions",
        FULL: "Fully booked",
        NONE: "No sessions"
    }[availability];

    return `
        <button
            type="button"
            class="${classes}"
            data-date="${date}"
            aria-label="${day}, ${MONTHS[getDateFromString(date).getMonth()]} ${day}. ${availabilityLabel}"
            ${isPast ? "disabled" : ""}
        >
            <span class="booking-calendar-day-number">
                ${day}
            </span>

            <span
                class="booking-calendar-day-indicator"
                aria-hidden="true"
            ></span>
        </button>
    `;
}

function renderCalendarGrid(year, month, dateDataMap, today) {
    const firstDay = getMonthStart(year, month);

    // Convert Sunday-based JS weekday to Monday-based calendar offset.
    const leadingEmptyDays = (firstDay.getDay() + 6) % 7;

    const daysInMonth = getDaysInMonth(year, month);

    const cells = [];

    for (let i = 0; i < leadingEmptyDays; i++) {
        cells.push(`
            <div class="booking-calendar-day booking-calendar-day--empty"
                aria-hidden="true"
            ></div>
        `);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = getLocalDateString(
            new Date(year, month, day)
        );

        const dateData = dateDataMap.get(date);

        cells.push(
            renderCalendarDay(day, dateData, today)
        );
    }

    return cells.join("");
}

function renderCalendar(
    container,
    year,
    month,
    dateDataMap,
    today,
    loading = false
) {
    const monthName = MONTHS[month];

    container.innerHTML = `
        <div class="booking-calendar">
            <div class="booking-calendar-navigation">
                <button
                    type="button"
                    class="booking-calendar-nav-button"
                    data-action="previous-month"
                    aria-label="Previous month"
                >
                    <span aria-hidden="true">&larr;</span>
                </button>

                <h3 class="booking-calendar-month">
                    ${monthName} ${year}
                </h3>

                <button
                    type="button"
                    class="booking-calendar-nav-button"
                    data-action="next-month"
                    aria-label="Next month"
                >
                    <span aria-hidden="true">&rarr;</span>
                </button>
            </div>

            <div class="booking-calendar-weekdays">
                ${renderWeekdays()}
            </div>

            <div class="booking-calendar-grid">
                ${
                    loading
                        ? `<p class="booking-calendar-message">
                               Loading availability...
                           </p>`
                        : renderCalendarGrid(
                            year,
                            month,
                            dateDataMap,
                            today
                        )
                }
            </div>

            <div class="booking-calendar-legend">
                <span>
                    <i class="booking-calendar-legend-dot booking-calendar-legend-dot--available"></i>
                    Available
                </span>

                <span>
                    <i class="booking-calendar-legend-dot booking-calendar-legend-dot--full"></i>
                    Fully booked
                </span>

                <span>
                    <i class="booking-calendar-legend-dot booking-calendar-legend-dot--none"></i>
                    No sessions
                </span>
            </div>
        </div>
    `;
}

function renderCalendarError(container, year, month) {
    container.innerHTML = `
        <div class="booking-calendar-error">
            <p>Unable to load calendar availability.</p>

            <button
                type="button"
                data-action="retry"
            >
                Try again
            </button>
        </div>
    `;
}

async function fetchCalendarBaseData() {
    const [
        weeklyTimetable,
        overrides
    ] = await Promise.all([
        getWeeklyTimetable(),
        getUpcomingOverrides()
    ]);

    return {
        weeklyTimetable,
        overrideMap: getOverrideMap(overrides)
    };
}

async function fetchMonthAvailability(
    year,
    month,
    weeklyTimetable,
    overrideMap
) {
    const today = getTodayDateString();
    const daysInMonth = getDaysInMonth(year, month);

    const dateSessions = [];

    for (let day = 1; day <= daysInMonth; day++) {
        const date = getLocalDateString(
            new Date(year, month, day)
        );

        if (date < today) {
            continue;
        }

        const sessions = getSessionsForDate(
            date,
            weeklyTimetable,
            overrideMap
        );

        dateSessions.push({
            date,
            sessions
        });
    }

    // No need to query bookings for dates without sessions.
    const datesWithSessions = dateSessions.filter(
        item => item.sessions.length > 0
    );

    const bookingResults = await Promise.all(
        datesWithSessions.map(async item => ({
            date: item.date,
            bookings: await getBookingsForDate(item.date)
        }))
    );

    const bookingsMap = new Map(
        bookingResults.map(item => [
            item.date,
            item.bookings
        ])
    );

    const dateDataMap = new Map();

    for (const item of dateSessions) {
        dateDataMap.set(
            item.date,
            getCalendarDateData(
                item.date,
                weeklyTimetable,
                overrideMap,
                bookingsMap.get(item.date) ?? []
            )
        );
    }

    // Include past dates so they can be rendered as disabled.
    for (let day = 1; day <= daysInMonth; day++) {
        const date = getLocalDateString(
            new Date(year, month, day)
        );

        if (date >= today) {
            continue;
        }

        dateDataMap.set(date, {
            date,
            sessions: [],
            bookings: [],
            availability: "NONE"
        });
    }

    return dateDataMap;
}

export function initializeBookingCalendar(
    container,
    onDateSelect
) {
    if (!container) {
        throw new Error("Booking calendar container was not found.");
    }

    if (typeof onDateSelect !== "function") {
        throw new Error("A date selection callback is required.");
    }

    const now = new Date();

    let currentYear = now.getFullYear();
    let currentMonth = now.getMonth();

    let baseData = null;
    let selectedDate = null;
    let requestId = 0;
    let destroyed = false;

    async function loadMonth() {
        const currentRequestId = ++requestId;

        renderCalendar(
            container,
            currentYear,
            currentMonth,
            new Map(),
            getTodayDateString(),
            true
        );

        try {
            if (!baseData) {
                baseData = await fetchCalendarBaseData();
            }

            const dateDataMap = await fetchMonthAvailability(
                currentYear,
                currentMonth,
                baseData.weeklyTimetable,
                baseData.overrideMap
            );

            if (
                destroyed ||
                currentRequestId !== requestId
            ) {
                return;
            }

            renderCalendar(
                container,
                currentYear,
                currentMonth,
                dateDataMap,
                getTodayDateString()
            );

            // Preserve the selected date when navigating months.
            if (selectedDate) {
                const selectedButton = container.querySelector(
                    `[data-date="${selectedDate}"]`
                );

                selectedButton?.classList.add(
                    "booking-calendar-day--selected"
                );
            }
        } catch (error) {
            console.error("Unable to load booking calendar:", error);

            if (
                destroyed ||
                currentRequestId !== requestId
            ) {
                return;
            }

            renderCalendarError(
                container,
                currentYear,
                currentMonth
            );
        }
    }

    function handleCalendarClick(event) {
        const button = event.target.closest("button");

        if (!button || !container.contains(button)) {
            return;
        }

        const action = button.dataset.action;

        if (action === "previous-month") {
            currentMonth--;

            if (currentMonth < 0) {
                currentMonth = 11;
                currentYear--;
            }

            loadMonth();
            return;
        }

        if (action === "next-month") {
            currentMonth++;

            if (currentMonth > 11) {
                currentMonth = 0;
                currentYear++;
            }

            loadMonth();
            return;
        }

        if (action === "retry") {
            baseData = null;
            loadMonth();
            return;
        }

        const date = button.dataset.date;

        if (!date || button.disabled) {
            return;
        }

        selectedDate = date;

        container
            .querySelectorAll(".booking-calendar-day--selected")
            .forEach(element => {
                element.classList.remove(
                    "booking-calendar-day--selected"
                );
            });

        button.classList.add(
            "booking-calendar-day--selected"
        );

        onDateSelect(date);
    }

    container.addEventListener("click", handleCalendarClick);

    loadMonth();

    return function cleanupBookingCalendar() {
        destroyed = true;
        requestId++;

        container.removeEventListener(
            "click",
            handleCalendarClick
        );

        container.innerHTML = "";
    };
}

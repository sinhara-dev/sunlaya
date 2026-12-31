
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

const AVAILABILITY_LABELS = {
    AVAILABLE: "Available sessions",
    FULL: "Fully booked",
    NONE: "No sessions scheduled"
};


// --------------------------------------------------
// Date helpers
// --------------------------------------------------

function getMonthStart(year, month) {
    return new Date(year, month, 1);
}

function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

function getLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getDateFromString(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day);
}


// --------------------------------------------------
// Weekday headings
// --------------------------------------------------

function renderWeekdays() {
    return WEEKDAYS.map(day => `
        <div
            class="booking-calendar-weekday"
            aria-label="${day}"
        >
            ${day.slice(0, 3)}
        </div>
    `).join("");
}


// --------------------------------------------------
// Individual date cell
// --------------------------------------------------

function renderCalendarDay(day, dateData, today, selectedDate, maxDate) {
    const date = dateData.date;

    const isPast = date < today;
    const isBeyondRange = date > maxDate;
    const isToday = date === today;
    const isSelected = date === selectedDate;

    const availability = dateData.availability;

    const classes = [
        "booking-calendar-day",
        `booking-calendar-day--${availability.toLowerCase()}`,
        isToday ? "booking-calendar-day--today" : "",
        isSelected ? "booking-calendar-day--selected" : "",
        isPast ? "booking-calendar-day--past" : "",
        isBeyondRange ? "booking-calendar-day--beyond-range" : ""
    ].filter(Boolean).join(" ");

    const availabilityLabel =
        AVAILABILITY_LABELS[availability] ?? "Availability unknown";

    const dateObject = getDateFromString(date);

    const fullDate = new Intl.DateTimeFormat("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(dateObject);

    const disabled = isPast || isBeyondRange;

    const rangeLabel = isBeyondRange
        ? "Outside the booking window"
        : availabilityLabel;

    return `
        <button
            type="button"
            class="${classes}"
            data-date="${date}"
            aria-label="${fullDate}. ${rangeLabel}"
            aria-pressed="${isSelected}"
            ${disabled ? "disabled" : ""}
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


// --------------------------------------------------
// Calendar grid
// --------------------------------------------------

function renderCalendarGrid(
    year,
    month,
    dateDataMap,
    today,
    selectedDate,
    maxDate
) {
    const firstDay = getMonthStart(year, month);

    const leadingEmptyDays = (firstDay.getDay() + 6) % 7;
    const daysInMonth = getDaysInMonth(year, month);

    const cells = [];

    for (let i = 0; i < leadingEmptyDays; i++) {
        cells.push(`
            <div
                class="booking-calendar-day booking-calendar-day--empty"
                aria-hidden="true"
            ></div>
        `);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = getLocalDateString(
            new Date(year, month, day)
        );

        const dateData = dateDataMap.get(date);

        if (!dateData) {
            cells.push(`
                <div
                    class="booking-calendar-day booking-calendar-day--empty"
                    aria-hidden="true"
                ></div>
            `);

            continue;
        }

        cells.push(
            renderCalendarDay(
                day,
                dateData,
                today,
                selectedDate,
                maxDate
            )
        );
    }

    return cells.join("");
}


// --------------------------------------------------
// Loading state
// --------------------------------------------------

function renderLoadingState(year, month) {
    const firstDay = getMonthStart(year, month);
    const leadingEmptyDays = (firstDay.getDay() + 6) % 7;
    const daysInMonth = getDaysInMonth(year, month);

    const cellCount = Math.max(
        35,
        Math.ceil((leadingEmptyDays + daysInMonth) / 7) * 7
    );

    const skeletonDays = Array.from(
        { length: cellCount },
        () => `
            <div class="booking-calendar-skeleton-day">
                <span></span>
            </div>
        `
    ).join("");

    return `
        <div
            class="booking-calendar-loading"
            role="status"
            aria-label="Loading calendar availability"
        >
            <div class="booking-calendar-weekdays">
                ${renderWeekdays()}
            </div>

            <div class="booking-calendar-grid">
                ${skeletonDays}
            </div>

            <span class="booking-calendar-sr-only">
                Loading availability...
            </span>
        </div>
    `;
}


// --------------------------------------------------
// Calendar legend
// --------------------------------------------------


function renderLegend() {
    return `
        <div class="booking-calendar-legend">
            <span>
                <i
                    class="booking-calendar-legend-swatch
                        booking-calendar-legend-swatch--available"
                    aria-hidden="true"
                ></i>
                Available
            </span>

            <span>
                <i
                    class="booking-calendar-legend-swatch
                        booking-calendar-legend-swatch--full"
                    aria-hidden="true"
                ></i>
                Fully booked
            </span>

            <span>
                <i
                    class="booking-calendar-legend-swatch
                        booking-calendar-legend-swatch--none"
                    aria-hidden="true"
                ></i>
                Not scheduled
            </span>
        </div>
    `;
}



// --------------------------------------------------
// Main calendar view
// --------------------------------------------------

export function renderCalendar({
    year,
    month,
    dateDataMap = new Map(),
    today,
    maxDate,
    selectedDate = null,
    loading = false,
    canGoPrevious = true,
    canGoNext = true
}) {
    const monthName = MONTHS[month];

    const calendarContent = loading
        ? renderLoadingState(year, month)
        : `
            <div class="booking-calendar-weekdays">
                ${renderWeekdays()}
            </div>

            <div class="booking-calendar-grid">
                ${renderCalendarGrid(
                    year,
                    month,
                    dateDataMap,
                    today,
                    selectedDate,
                    maxDate
                )}
            </div>

            ${renderLegend()}
        `;

    return `
        <div class="booking-calendar">

            <div class="booking-calendar-navigation">
                <button
                    type="button"
                    class="booking-calendar-nav-button"
                    data-action="previous-month"
                    aria-label="Previous month"
                    ${canGoPrevious ? "" : "disabled"}
                >
                    <span aria-hidden="true">&larr;</span>
                </button>

                <h3
                    class="booking-calendar-month"
                    aria-live="polite"
                >
                    ${monthName} ${year}
                </h3>

                <button
                    type="button"
                    class="booking-calendar-nav-button"
                    data-action="next-month"
                    aria-label="Next month"
                    ${canGoNext ? "" : "disabled"}
                >
                    <span aria-hidden="true">&rarr;</span>
                </button>
            </div>

            <div class="booking-calendar-content">
                ${calendarContent}
            </div>

        </div>
    `;
}


// --------------------------------------------------
// Error view
// --------------------------------------------------

export function renderCalendarError() {
    return `
        <div class="booking-calendar-error" role="alert">
            <p>
                We couldn't load the calendar availability.
                Please try again.
            </p>

            <button
                type="button"
                data-action="retry"
            >
                Try Again
            </button>
        </div>
    `;
}

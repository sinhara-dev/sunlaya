
import {
    renderCalendarView,
    updateCalendarSelection,
    centerCalendarDate
} from "./calendar-view.js";

const DATE_COUNT = 30;

function formatLocalDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function generateUpcomingDates(count = DATE_COUNT) {
    const today = new Date();

    today.setHours(12, 0, 0, 0);

    return Array.from({ length: count }, (_, index) => {
        const date = new Date(today);

        date.setDate(today.getDate() + index);

        return formatLocalDate(date);
    });
}

export function initializeCalendar(container, onDateSelect) {
    if (!container) {
        throw new Error("Calendar container is required.");
    }

    const dates = generateUpcomingDates();
    let selectedDate = dates[0];

    container.innerHTML = renderCalendarView(
        dates,
        selectedDate
    );

    const handleDateClick = event => {
        const button = event.target.closest(".booking-date");

        if (!button || !container.contains(button)) {
            return;
        }

        const date = button.dataset.date;

        if (!dates.includes(date) || date === selectedDate) {
            return;
        }

        selectedDate = date;

        updateCalendarSelection(container, selectedDate);
        centerCalendarDate(container, selectedDate);

        onDateSelect?.(selectedDate);
    };

    container.addEventListener("click", handleDateClick);

requestAnimationFrame(() => {
    centerCalendarDate(container, selectedDate, "auto");
});

    // Load the initially selected date.
    onDateSelect?.(selectedDate);

    return {
        getSelectedDate() {
            return selectedDate;
        },

        selectDate(date) {
            if (!dates.includes(date)) {
                return false;
            }

            if (date === selectedDate) {
                return true;
            }

            selectedDate = date;

            updateCalendarSelection(container, selectedDate);
            centerCalendarDate(container, selectedDate);

            onDateSelect?.(selectedDate);

            return true;
        },

        getAvailableDates() {
            return [...dates];
        },

        destroy() {
            container.removeEventListener("click", handleDateClick);
        }
    };
}

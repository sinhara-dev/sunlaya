import {
    fetchCalendarBaseData,
    fetchMonthAvailability,
    fetchDateAvailability,
    getTodayDateString
} from "./calendar-data.js";

import {
    createDateSelection
} from "./date-selection.js";

import {
    renderCalendar,
    renderCalendarError
} from "./calendar-view.js";

const BOOKING_WINDOW_DAYS = 35;

function getDateOffsetString(dateString, offset) {
    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() + offset);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getMonthKey(year, month) {
    return year * 12 + month;
}

export function initializeBookingCalendar(container, onDateSelect) {
    if (!container) {
        throw new Error("Calendar container is required.");
    }

    const today = getTodayDateString();
    const maxDate = getDateOffsetString(
        today,
        BOOKING_WINDOW_DAYS - 1
    );

    const todayObject = new Date(`${today}T00:00:00`);
    const minimumMonthKey = getMonthKey(
        todayObject.getFullYear(),
        todayObject.getMonth()
    );

    const maximumDateObject = new Date(`${maxDate}T00:00:00`);
    const maximumMonthKey = getMonthKey(
        maximumDateObject.getFullYear(),
        maximumDateObject.getMonth()
    );

    let currentYear = todayObject.getFullYear();
    let currentMonth = todayObject.getMonth();

    let baseData = null;
    let baseDataPromise = null;
    let dateDataMap = new Map();

    let requestId = 0;
    let destroyed = false;

    const dateSelection = createDateSelection(date => {
        onDateSelect?.(date, dateDataMap.get(date));
    });

    function canGoPrevious() {
        return getMonthKey(currentYear, currentMonth) > minimumMonthKey;
    }

    function canGoNext() {
        return getMonthKey(currentYear, currentMonth) < maximumMonthKey;
    }

    function renderCurrentCalendar(loading = false) {
        container.innerHTML = renderCalendar({
            year: currentYear,
            month: currentMonth,
            dateDataMap,
            today,
            maxDate,
            selectedDate: dateSelection.getSelectedDate(),
            loading,
            canGoPrevious: canGoPrevious(),
            canGoNext: canGoNext()
        });
    }

    async function getBaseData() {
        if (baseData) {
            return baseData;
        }

        if (!baseDataPromise) {
            baseDataPromise = fetchCalendarBaseData()
                .then(data => {
                    baseData = data;
                    return data;
                })
                .catch(error => {
                    baseDataPromise = null;
                    throw error;
                });
        }

        return baseDataPromise;
    }

    async function loadMonth() {
        const currentRequestId = ++requestId;

        renderCurrentCalendar(true);

        try {
            const data = await getBaseData();

            if (destroyed || currentRequestId !== requestId) {
                return;
            }

            const result = await fetchMonthAvailability(
                currentYear,
                currentMonth,
                data.weeklyTimetable,
                data.overrideMap
            );

            if (destroyed || currentRequestId !== requestId) {
                return;
            }

            dateDataMap = result;
            renderCurrentCalendar(false);
        } catch (error) {
            if (destroyed || currentRequestId !== requestId) {
                return;
            }

            console.error("Failed to load booking calendar:", error);
            container.innerHTML = renderCalendarError();
        }
    }

    async function refreshDate(date) {
        if (destroyed || !dateDataMap.has(date)) {
            return;
        }

        const currentRequestId = requestId;

        try {
            const data = await getBaseData();

            if (
                destroyed ||
                currentRequestId !== requestId
            ) {
                return;
            }

            const refreshedDateData = await fetchDateAvailability(
                date,
                data.weeklyTimetable,
                data.overrideMap
            );

            if (
                destroyed ||
                currentRequestId !== requestId ||
                !dateDataMap.has(date)
            ) {
                return;
            }

            dateDataMap.set(date, refreshedDateData);

            renderCurrentCalendar(false);
        } catch (error) {
            console.error(
                `Failed to refresh booking availability for ${date}:`,
                error
            );
        }
    }

    function changeMonth(offset) {
        const targetDate = new Date(
            currentYear,
            currentMonth + offset,
            1
        );

        const targetMonthKey = getMonthKey(
            targetDate.getFullYear(),
            targetDate.getMonth()
        );

        if (
            targetMonthKey < minimumMonthKey ||
            targetMonthKey > maximumMonthKey
        ) {
            return;
        }

        currentYear = targetDate.getFullYear();
        currentMonth = targetDate.getMonth();

        dateDataMap = new Map();

        loadMonth();
    }

    function handleDateSelection(date) {
        if (
            !date ||
            date < today ||
            date > maxDate ||
            !dateDataMap.has(date)
        ) {
            return;
        }

        dateSelection.selectDate(date);
        renderCurrentCalendar(false);
    }

    function handleCalendarClick(event) {
        const button = event.target.closest("button");

        if (
            !button ||
            !container.contains(button) ||
            button.disabled
        ) {
            return;
        }

        const action = button.dataset.action;

        if (action === "previous-month") {
            changeMonth(-1);
            return;
        }

        if (action === "next-month") {
            changeMonth(1);
            return;
        }

        if (action === "retry") {
            loadMonth();
            return;
        }

        const date = button.dataset.date;

        if (date) {
            handleDateSelection(date);
        }
    }

    container.addEventListener("click", handleCalendarClick);

    loadMonth();

    function cleanup() {
        destroyed = true;
        requestId++;

        container.removeEventListener("click", handleCalendarClick);
        container.innerHTML = "";
    }

    return {
        refreshDate,
        cleanup
    };
}

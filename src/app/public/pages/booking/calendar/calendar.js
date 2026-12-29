
import {
    fetchCalendarBaseData,
    fetchMonthAvailability,
    getTodayDateString
} from "./calendar-data.js";

import {
    createDateSelection
} from "./date-selection.js";

import {
    renderCalendar,
    renderCalendarError
} from "./calendar-view.js";


export function initializeBookingCalendar(container, onDateSelect) {
    if (!container) {
        throw new Error("Calendar container is required.");
    }

    let currentDate = new Date();
    let currentYear = currentDate.getFullYear();
    let currentMonth = currentDate.getMonth();

    let baseData = null;
    let baseDataPromise = null;

    let dateDataMap = new Map();

    let requestId = 0;
    let destroyed = false;

    const dateSelection = createDateSelection(date => {
        onDateSelect?.(date, dateDataMap.get(date));
    });


    // ----------------------------------------------
    // Render current calendar state
    // ----------------------------------------------

    function renderCurrentCalendar(loading = false) {
        container.innerHTML = renderCalendar({
            year: currentYear,
            month: currentMonth,
            dateDataMap,
            today: getTodayDateString(),
            selectedDate: dateSelection.getSelectedDate(),
            loading
        });
    }


    // ----------------------------------------------
    // Load base data
    // ----------------------------------------------

    async function getBaseData() {
        if (baseData) {
            return baseData;
        }

        if (!baseDataPromise) {
            baseDataPromise = fetchCalendarBaseData();
        }

        try {
            baseData = await baseDataPromise;
            return baseData;

        } catch (error) {
            baseDataPromise = null;
            throw error;
        }
    }


    // ----------------------------------------------
    // Load calendar data
    // ----------------------------------------------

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


    // ----------------------------------------------
    // Month navigation
    // ----------------------------------------------

    function changeMonth(offset) {
        currentDate = new Date(
            currentYear,
            currentMonth + offset,
            1
        );

        currentYear = currentDate.getFullYear();
        currentMonth = currentDate.getMonth();

        dateDataMap = new Map();

        loadMonth();
    }


    // ----------------------------------------------
    // Date selection
    // ----------------------------------------------

    function handleDateSelection(date) {
        const dateData = dateDataMap.get(date);

        if (!dateData || date < getTodayDateString()) {
            return;
        }

        dateSelection.selectDate(date);

        renderCurrentCalendar(false);
    }


    // ----------------------------------------------
    // Event delegation
    // ----------------------------------------------

    function handleCalendarClick(event) {
        const button = event.target.closest("button");

        if (!button || !container.contains(button)) {
            return;
        }

        if (button.disabled) {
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


    // ----------------------------------------------
    // Initialization
    // ----------------------------------------------

    container.addEventListener("click", handleCalendarClick);

    loadMonth();


    // ----------------------------------------------
    // Cleanup
    // ----------------------------------------------

    return function cleanup() {
        destroyed = true;
        requestId++;

        container.removeEventListener(
            "click",
            handleCalendarClick
        );

        container.innerHTML = "";
    };
}

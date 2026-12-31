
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

import {
    BOOKING_WINDOW_DAYS,
    getDateOffsetString,
    getMonthKey,
    getDateLabel
} from "./calendar-utils.js";

export function initializeBookingCalendar(container, onDateSelect) {
    if (!container) {
        throw new Error("Calendar container is required.");
    }

    if (
        onDateSelect !== undefined &&
        typeof onDateSelect !== "function"
    ) {
        throw new Error("Date selection callback must be a function.");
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

    const dateDataMap = new Map();

    const dateSelection = createDateSelection();

    let confirmedDate = null;
    let isOpen = false;
    let isLoading = false;
    let hasLoadError = false;

    let requestId = 0;
    let destroyed = false;

    let previousFocusElement = null;
    let previousBodyOverflow = "";

    // ----------------------------------------------
    // Month navigation
    // ----------------------------------------------

    function canGoPrevious() {
        return (
            getMonthKey(currentYear, currentMonth) >
            minimumMonthKey
        );
    }

    function canGoNext() {
        return (
            getMonthKey(currentYear, currentMonth) <
            maximumMonthKey
        );
    }

    // ----------------------------------------------
    // Calendar rendering
    // ----------------------------------------------

    function renderCalendarContent(loading = false) {
        if (hasLoadError && !loading) {
            return renderCalendarError();
        }

        return renderCalendar({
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

    function renderCurrentCalendar() {
        const pendingDate = dateSelection.getSelectedDate();

        container.innerHTML = `
            <div class="booking-date-selector">
                <button
                    type="button"
                    class="booking-date-selector-button"
                    data-action="open-calendar"
                    aria-haspopup="dialog"
                    aria-expanded="${isOpen}"
                    aria-controls="booking-calendar-dialog"
                >
                    <span class="booking-date-selector-content">
                        <span class="booking-date-selector-label">
                            ${confirmedDate ? "Selected date" : "Select your date"}
                        </span>

                        <span class="booking-date-selector-value">
                            ${getDateLabel(confirmedDate)}
                        </span>

                        <span class="booking-date-selector-hint">
                            Tap to ${confirmedDate ? "change" : "choose"} your date
                        </span>
                    </span>

                    <span class="booking-date-selector-icon" aria-hidden="true">
                        <span class="booking-date-selector-icon-symbol">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-days preview-icon">
                                <path d="M8 2v3" />
                                <path d="M16 2v3" />
                                <rect x="3" y="3" width="18" height="18" rx="2" />
                                <path d="M3 9h18" />
                                <path d="M8 13h.01" />
                                <path d="M12 13h.01" />
                                <path d="M16 13h.01" />
                                <path d="M8 17h.01" />
                                <path d="M12 17h.01" />
                                <path d="M16 17h.01" />
                            </svg>
                        
                        </span>
                        <span class="booking-date-selector-icon-label">Change</span>
                    </span>
                </button>
            </div>

            <div
                class="booking-calendar-overlay"
                ${isOpen ? "" : "hidden"}
            >
                <div
                    class="booking-calendar-backdrop"
                    data-action="close-calendar"
                    aria-hidden="true"
                ></div>

                <section
                    id="booking-calendar-dialog"
                    class="booking-calendar-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="booking-calendar-dialog-title"
                    tabindex="-1"
                >
                    <header class="booking-calendar-dialog-header">
                        <div>
                            <span class="booking-calendar-dialog-eyebrow">
                                SUNLAYA · APPOINTMENTS
                            </span>

                            <h2 id="booking-calendar-dialog-title">
                                Choose a date
                            </h2>

                            <p>
                                Select a date to explore available sessions.
                            </p>
                        </div>

                        <button
                            type="button"
                            class="booking-calendar-close-button"
                            data-action="cancel-date"
                            aria-label="Close calendar"
                        >
                            &times;
                        </button>
                    </header>

                    <div class="booking-calendar-dialog-content">
                        ${renderCalendarContent(isLoading)}
                    </div>

                    <footer class="booking-calendar-dialog-footer">
                        <div class="booking-calendar-selected-date">
                            <span>Selected date</span>

                            <strong data-role="selected-date">
                                ${pendingDate
                ? getDateLabel(pendingDate)
                : "No date selected"}
                            </strong>
                        </div>

                        <div class="booking-calendar-dialog-actions">
                            <button
                                type="button"
                                class="booking-calendar-cancel-button"
                                data-action="cancel-date"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                class="booking-calendar-confirm-button"
                                data-action="confirm-date"
                                ${pendingDate && dateDataMap.has(pendingDate)
                ? ""
                : "disabled"}
                            >
                                Confirm date
                            </button>
                        </div>
                    </footer>
                </section>
            </div>
        `;
    }

// Update calendar content

function updateDialogContent(focusSelector = null) {
    if (!isOpen) {
        return;
    }

    const dialogContent = container.querySelector(
        ".booking-calendar-dialog-content"
    );

    if (!dialogContent) {
        return;
    }

    const activeAction = focusSelector ||
        document.activeElement?.dataset?.action;

    dialogContent.innerHTML = renderCalendarContent(isLoading);

    updateSelectedDateDisplay();

    if (activeAction) {
        container
            .querySelector(`[data-action="${activeAction}"]`)
            ?.focus();
    }
}

    function updateSelectedDateDisplay() {
        const selectedDate = dateSelection.getSelectedDate();

        const selectedDateElement = container.querySelector(
            '[data-role="selected-date"]'
        );

        const confirmButton = container.querySelector(
            '[data-action="confirm-date"]'
        );

        if (selectedDateElement) {
            selectedDateElement.textContent = selectedDate
                ? getDateLabel(selectedDate)
                : "No date selected";
        }

        if (confirmButton) {
            confirmButton.disabled = !(
                selectedDate &&
                dateDataMap.has(selectedDate)
            );
        }
    }

    // ----------------------------------------------
    // Base data
    // ----------------------------------------------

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

    // ----------------------------------------------
    // Month availability
    // ----------------------------------------------

    async function loadMonth() {
        const currentRequestId = ++requestId;

        isLoading = true;
        hasLoadError = false;

        updateDialogContent();

        try {
            const data = await getBaseData();

            if (
                destroyed ||
                currentRequestId !== requestId
            ) {
                return;
            }

            const result = await fetchMonthAvailability(
                currentYear,
                currentMonth,
                data.weeklyTimetable,
                data.overrideMap
            );

            if (
                destroyed ||
                currentRequestId !== requestId
            ) {
                return;
            }

            for (const [date, dateData] of result) {
                dateDataMap.set(date, dateData);
            }

            isLoading = false;
            hasLoadError = false;

            updateDialogContent();
        } catch (error) {
            if (
                destroyed ||
                currentRequestId !== requestId
            ) {
                return;
            }

            console.error(
                "Failed to load booking calendar:",
                error
            );

            isLoading = false;
            hasLoadError = true;

            updateDialogContent();
        }
    }

    // ----------------------------------------------
    // Refresh individual date availability
    // ----------------------------------------------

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

            if (isOpen) {
                updateDialogContent();
            }
        } catch (error) {
            console.error(
                `Failed to refresh booking availability for ${date}:`,
                error
            );
        }
    }

    // ----------------------------------------------
    // Change month
    // ----------------------------------------------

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

        loadMonth();
    }

    function hasCurrentMonthData() {
        return [...dateDataMap.keys()].some(date => {
            const [year, month] = date.split("-").map(Number);

            return (
                year === currentYear &&
                month - 1 === currentMonth
            );
        });
    }

    // ----------------------------------------------
    // Open calendar
    // ----------------------------------------------

    function openCalendar() {
        if (isOpen) {
            return;
        }

        previousFocusElement = document.activeElement;

        previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        isOpen = true;

        if (confirmedDate) {
            dateSelection.selectDate(confirmedDate);

            const [year, month] = confirmedDate
                .split("-")
                .map(Number);

            currentYear = year;
            currentMonth = month - 1;
        } else {
            dateSelection.clearSelection();
        }

        renderCurrentCalendar();

        container
            .querySelector(".booking-calendar-dialog")
            ?.focus();

        if (!hasCurrentMonthData() && !isLoading) {
            loadMonth();
        }
    }

    // ----------------------------------------------
    // Close calendar without confirming
    // ----------------------------------------------

    function closeCalendar() {
        if (!isOpen) {
            return;
        }

        isOpen = false;

        if (confirmedDate) {
            dateSelection.selectDate(confirmedDate);
        } else {
            dateSelection.clearSelection();
        }

        document.body.style.overflow = previousBodyOverflow;

        renderCurrentCalendar();

        container
            .querySelector('[data-action="open-calendar"]')
            ?.focus();

        previousFocusElement = null;
    }

    // ----------------------------------------------
    // Confirm selected date
    // ----------------------------------------------

    function confirmDate() {
        if (!isOpen) {
            return;
        }

        const date = dateSelection.getSelectedDate();

        if (!date || !dateDataMap.has(date)) {
            return;
        }

        const dateData = dateDataMap.get(date);

        confirmedDate = date;
        isOpen = false;

        document.body.style.overflow = previousBodyOverflow;

        renderCurrentCalendar();

        container
            .querySelector('[data-action="open-calendar"]')
            ?.focus();

        previousFocusElement = null;

        onDateSelect?.(confirmedDate, dateData);
    }

    // Temporary date selection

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

        // Update only the date cells and selected-date display.
        updateDialogContent();

        updateSelectedDateDisplay();

        container
            .querySelector(`[data-date="${date}"]`)
            ?.focus();
    }

    // ----------------------------------------------
    // Keyboard focus management
    // ----------------------------------------------

    function handleKeydown(event) {
        if (!isOpen) {
            return;
        }

        if (event.key === "Escape") {
            event.preventDefault();
            closeCalendar();
            return;
        }

        if (event.key !== "Tab") {
            return;
        }

        const dialog = container.querySelector(
            ".booking-calendar-dialog"
        );

        if (!dialog) {
            return;
        }

        const focusableElements = [
            ...dialog.querySelectorAll(
                'button:not(:disabled):not([hidden]), [href], input:not(:disabled), [tabindex]:not([tabindex="-1"])'
            )
        ].filter(element => {
            return element.getClientRects().length > 0;
        });

        if (!focusableElements.length) {
            event.preventDefault();
            dialog.focus();
            return;
        }

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[
            focusableElements.length - 1
        ];

        if (
            event.shiftKey &&
            (
                document.activeElement === firstElement ||
                document.activeElement === dialog
            )
        ) {
            event.preventDefault();
            lastElement.focus();
            return;
        }

        if (
            !event.shiftKey &&
            document.activeElement === lastElement
        ) {
            event.preventDefault();
            firstElement.focus();
        }
    }

    // ----------------------------------------------
    // Click handling
    // ----------------------------------------------

    function handleCalendarClick(event) {
        const target = event.target.closest("[data-action], [data-date]");

        if (!target || !container.contains(target)) {
            return;
        }

        const action = target.dataset.action;

        if (action === "open-calendar") {
            openCalendar();
            return;
        }

        if (action === "close-calendar") {
            closeCalendar();
            return;
        }

        if (action === "cancel-date") {
            closeCalendar();
            return;
        }

        if (action === "confirm-date") {
            if (!target.disabled) {
                confirmDate();
            }

            return;
        }

        if (target.disabled) {
            return;
        }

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

        const date = target.dataset.date;

        if (date) {
            handleDateSelection(date);
        }
    }

    // ----------------------------------------------
    // Initialize
    // ----------------------------------------------

    container.addEventListener(
        "click",
        handleCalendarClick
    );

    document.addEventListener(
        "keydown",
        handleKeydown
    );

    // Render the date selector immediately.
    renderCurrentCalendar();

    // Load the current month's availability in advance.
    loadMonth();

    // ----------------------------------------------
    // Cleanup
    // ----------------------------------------------

    function cleanup() {
        destroyed = true;
        requestId++;

        container.removeEventListener(
            "click",
            handleCalendarClick
        );

        document.removeEventListener(
            "keydown",
            handleKeydown
        );

        document.body.style.overflow = previousBodyOverflow;

        confirmedDate = null;
        dateDataMap.clear();

        container.innerHTML = "";
    }

    return {
        refreshDate,
        cleanup
    };
}

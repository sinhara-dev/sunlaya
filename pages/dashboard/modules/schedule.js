import {
    apiRequest,
    getSessionToken
} from "../../../shared/js/auth.js";

const WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

async function getActiveTrainers() {
    const token = getSessionToken();

    if (!token) {
        throw new Error(
            "Your session has expired. Please sign in again."
        );
    }

    const response = await apiRequest({
        action: "getActiveTrainers",
        token
    });

    if (!response.success) {
        throw new Error(
            response.error?.message ||
            "Unable to load the list of active trainers."
        );
    }

    return Array.isArray(response.data)
        ? response.data
        : [];
}

async function loadWeeklyTimetable() {
    const token = getSessionToken();

    if (!token) {
        throw new Error(
            "Your session has expired. Please sign in again."
        );
    }

    const response = await apiRequest({
        action: "getWeeklyTimetable",
        token
    });

    if (!response.success) {
        throw new Error(
            response.error?.message ||
            "Unable to load the weekly timetable."
        );
    }

    const data = response.data || {};
    const backendTimetable = data.timetable || {};

    // Convert backend weekday names to the frontend format.
    const timetable = Object.fromEntries(
        WEEKDAYS.map(day => [
            day,
            Array.isArray(backendTimetable[day.toUpperCase()])
                ? backendTimetable[day.toUpperCase()].map(session => ({
                    title: session.title || "",
                    startTime: session.startTime || "",
                    endTime: session.endTime || "",
                    trainerId: session.trainerId || "",
                    bookingMode: session.bookingMode || "INSTANT",
                    cost: session.cost ?? 0
                }))
                : []
        ])
    );

    return {
        trainers: Array.isArray(data.trainers)
            ? data.trainers.filter(trainer => trainer.active)
            : [],
        timetable
    };
}


export function initSchedule(root, options = {}) {
    if (!root) return null;

    const { onNavigate } = options;

    let currentScreen = "overview";
    let weeklyTimetable = null;
    let trainers = [];
    let selectedWeekday = null;
    let selectedDate = "";
    let dateSessions = [];
    let selectedDateSession = null;
    let isDateClosed = false;
    let isDateInfoLoading = false;
    let dateInfoRequestId = 0;
    let monthSessionCache = new Map();
    let knownDateClosedStates = new Map();
    let dateFormMode = null; // "add" | "edit" | null
    let selectedDeleteSessionId = null;
    let isLoadingTrainers = false;
    let dateFormError = "";
    let dateInfoError = "";
    let isSavingDateAction = false;

    renderOverview();

    root.addEventListener("click", handleClick);
    root.addEventListener("change", handleChange);
    root.addEventListener("submit", handleSubmit);

    function navigate(screen, options = {}) {

        const { fromHistory = false } = options;

        if (currentScreen === screen) return;

        currentScreen = screen;

        // Let dashboard.js maintain the shared browser history.
        // History restoration must not create another history entry.
        if (!fromHistory) {
            onNavigate?.(screen);
        }

        if (screen === "overview") {
            renderOverview();
        } else if (screen === "weekly") {
            renderWeeklyTimetable();
        } else if (screen === "weekday-editor") {
            renderWeekdayEditor();
        } else if (screen === "specific-date") {
            renderSpecificDate();
        }
    }

    function renderOverview() {
        root.innerHTML = `
            <div class="schedule-module">
                <div class="schedule-option-grid">
                    <button class="schedule-option-card" data-action="open-weekly">
                        <span class="schedule-option-icon">↻</span>
                        <span class="schedule-option-content">
                            <strong>Weekly Timetable</strong>
                            <span>Manage recurring sessions for each day of the week.</span>
                        </span>
                        <span class="schedule-option-arrow">→</span>
                    </button>

                    <button class="schedule-option-card" data-action="open-specific-date">
                        <span class="schedule-option-icon">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-1 preview-icon">
                                <path d="M11 13h1v4" />
                                <path d="M16 2v3" />
                                <path d="M3 9h18" />
                                <path d="M8 2v3" />
                                <rect x="3" y="3" width="18" height="18" rx="2" />
                            </svg>                        
                        </span>
                        <span class="schedule-option-content">
                            <strong>Specific Date</strong>
                            <span>Add, modify, or close sessions for a particular date.</span>
                        </span>
                        <span class="schedule-option-arrow">→</span>
                    </button>
                </div>
            </div>
        `;
    }

    async function renderWeeklyTimetable() {
        root.innerHTML = `
            <div class="schedule-module">
                <button class="schedule-back-button" data-action="back-overview">
                    ← Back to Schedule
                </button>

                <div class="schedule-heading">
                    <div>
                        <h2>Weekly Timetable</h2>
                        <p>Choose a day to view or edit its recurring sessions.</p>
                    </div>
                </div>

                <div class="schedule-weekly-content">
                    <div class="schedule-loading">
                        <span class="schedule-spinner"></span>
                        <p>Loading weekly timetable...</p>
                    </div>
                </div>
            </div>
        `;

        const content = root.querySelector(".schedule-weekly-content");

        try {
            // One data read when the weekly timetable is first opened.
            // All weekday rows and editors reuse this cached object.
            if (weeklyTimetable === null) {
                const data = await loadWeeklyTimetable();

                weeklyTimetable = data.timetable;
                trainers = data.trainers.filter(trainer => trainer.active);
            }

            // Ignore a stale response if the user has navigated elsewhere.
            if (currentScreen !== "weekly") return;

            content.innerHTML = `
                <div class="schedule-weekday-list">
                    ${WEEKDAYS.map(day => renderWeekdayRow(day)).join("")}
                </div>
            `;
        } catch (error) {
            content.innerHTML = `
                <div class="schedule-message schedule-error">
                    <p>Unable to load the weekly timetable.</p>
                    <button class="button button-light" data-action="retry-weekly">
                        Try again
                    </button>
                </div>
            `;
            console.error("Weekly timetable load failed:", error);
        }
    }

    function renderWeekdayRow(day) {
        const sessions = weeklyTimetable?.[day] || [];

        return `
        <button class="schedule-weekday-row"
                data-action="edit-weekday"
                data-weekday="${day}">

            <span class="schedule-weekday-info">
                <strong>${day}</strong>
                <span>
                    ${sessions.length === 0
                ? "No sessions configured"
                : `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"} configured`
            }
                </span>
            </span>

            <span class="schedule-weekday-meta">
                <span class="schedule-option-arrow">→</span>
            </span>
        </button>
    `;
    }

    function renderWeekdayEditor() {
        const sessions = weeklyTimetable?.[selectedWeekday] || [];

        root.innerHTML = `
            <div class="schedule-module">
                <button class="schedule-back-button" data-action="back-weekly">
                    ← Back to Weekly Timetable
                </button>

                <div class="schedule-heading">
                    <div>
                        <h2>${selectedWeekday}</h2>
                        <p>Changes apply to future ${selectedWeekday}s, starting from the next occurrence.</p>
                    </div>
                </div>

                <form class="schedule-editor-form" id="weekday-form">
                    <div class="schedule-editor-header">
                        <div>
                            <h3>Sessions</h3>
                        </div>
                        <button type="button" class="button button-light"
                                data-action="add-weekday-session">
                            + Add Session
                        </button>
                    </div>

                    <div class="schedule-session-list" id="weekday-session-list">
                        ${sessions.length
                ? sessions.map((session, index) =>
                    renderSessionEditor(session, index)
                ).join("")
                : `<div class="schedule-empty">
                                No sessions configured for ${selectedWeekday}.
                               </div>`
            }
                    </div>

                    <div class="schedule-notice">
                        <strong>Change effective date</strong>
                        <p>This change will apply from the next ${selectedWeekday}.
                           Existing bookings must not be affected.</p>
                    </div>

                    <div class="schedule-form-actions">
                        <button type="button" class="button button-outline"
                                data-action="back-weekly">
                            Cancel
                        </button>
                        <button type="submit" class="button button-primary">
                            Save Changes
                        </button>
                    </div>
                </form>
            </div>
        `;
    }

    function renderSessionEditor(session, index, showRemoveButton = true) {
        const trainerOptions = trainers.map(trainer => `
            <option value="${escapeHtml(trainer.trainer_id)}"
                ${String(session.trainerId) === String(trainer.trainer_id) ? "selected" : ""}>
                ${escapeHtml(trainer.name)}
            </option>
        `).join("");

        return `
        <div class="schedule-session-editor">
            <div class="schedule-session-editor-top">
                <strong>Session ${index + 1}</strong>

                ${showRemoveButton ? `
                    <button type="button"
                            class="schedule-remove-button"
                            data-action="remove-session"
                            data-index="${index}">
                        Remove
                    </button>
                ` : ""}
            </div>

            <div class="schedule-field-grid">
                <label class="schedule-field">
                    <span>Session title</span>
                    <input type="text"
                           name="title"
                           value="${escapeHtml(session.title || "")}"
                           placeholder="e.g. Individual Session"
                           maxlength="100"
                           required>
                </label>

                <label class="schedule-field">
                    <span>Trainer</span>
                    <select name="trainerId" required>
                        <option value="">Select trainer</option>
                        ${trainerOptions}
                    </select>
                </label>

                <label class="schedule-field">
                    <span>Starting time</span>
                    <input type="time"
                           name="startTime"
                           value="${escapeHtml(session.startTime || "")}"
                           required>
                </label>

                <label class="schedule-field">
                    <span>Ending time</span>
                    <input type="time"
                           name="endTime"
                           value="${escapeHtml(session.endTime || "")}"
                           required>
                </label>

                <label class="schedule-field">
                    <span>Session cost (₹)</span>
                    <input type="number"
                           name="cost"
                           value="${Number(session.cost ?? 0)}"
                           min="0"
                           step="1"
                           placeholder="e.g. 1500"
                           required>
                </label>                

                <label class="schedule-field">
                    <span>Booking type</span>
                    <select name="bookingMode">
                        <option value="INSTANT"
                            ${session.bookingMode === "INSTANT" ? "selected" : ""}>
                            Instant booking
                        </option>

                        <option value="APPROVAL_REQUIRED"
                            ${session.bookingMode === "APPROVAL_REQUIRED" ? "selected" : ""}>
                            Requires approval
                        </option>
                    </select>
                </label>
            </div>
        </div>
    `;
    }

    async function renderSpecificDate() {
        const today = new Date();
        const todayString = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
        selectedDate ||= todayString;
        dateInfoRequestId++;
        selectedDateSession = null;
        selectedDeleteSessionId = null;
        dateFormMode = null;
        dateFormError = "";
        dateInfoError = "";
        isLoadingTrainers = false;
        syncSelectedDateFromCache();
        const hasCachedMonth = monthSessionCache.has(getSelectedMonthKey());
        isDateInfoLoading = !hasCachedMonth;

        root.innerHTML = `
            <div class="schedule-module">
                <button class="schedule-back-button" data-action="back-overview">← Back to Schedule</button>
                <div class="schedule-heading"><div><h2>Specific Date</h2><p>Manage sessions for an individual date without changing the weekly timetable.</p></div></div>
                <div class="schedule-date-workspace">
                    <div class="schedule-date-toolbar">
                        <label class="schedule-field schedule-date-picker-field"><span>Select date</span><input type="date" id="schedule-date" value="${selectedDate}" min="${todayString}"></label>
                    </div>
                    <div id="schedule-date-workspace-content"></div>
                </div>
            </div>`;
        renderDateWorkspace();
        if (!hasCachedMonth) await loadDateSessions();
    }

    function handleClick(event) {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        switch (button.dataset.action) {
            case "open-weekly":
                navigate("weekly");
                break;

            case "open-specific-date":
                navigate("specific-date");
                break;

            case "back-overview":
                window.history.back();
                break;

            case "back-weekly":
                window.history.back();
                break;

            case "edit-weekday":
                selectedWeekday = button.dataset.weekday;
                navigate("weekday-editor");
                break;

            case "retry-weekly":
                weeklyTimetable = null;
                renderWeeklyTimetable();
                break;

            case "add-weekday-session":
                addWeekdaySession();
                break;

            case "remove-session":
                removeWeekdaySession(Number(button.dataset.index));
                break;

            case "retry-date-info":
                loadDateSessions(true);
                break;

            case "retry-date-trainers":
                openDateSessionForm(
                    dateFormMode || "add",
                    dateFormMode === "edit"
                        ? selectedDateSession?.id ?? selectedDateSession?.session_id
                        : null
                );
                break;

            case "add-date-session":
                openDateSessionForm("add");
                break;

            case "edit-date-session":
                openDateSessionForm("edit", button.dataset.sessionId);
                break;

            case "delete-date-session":
                {
                    const id = String(button.dataset.sessionId);

                    const session = dateSessions.find(item => String(item.id ?? item.session_id) === id);

                    if (!session || !session.canModify || isDateClosed) return;

                    selectedDateSession = null;
                    selectedDeleteSessionId = id;
                    dateFormError = "";
                    renderDateWorkspace();
                    break;
                }
                
            case "cancel-delete-date-session":
                selectedDeleteSessionId = null;
                dateFormError = "";
                renderDateWorkspace();
                break;

            case "cancel-date-form":
                selectedDateSession = null;
                dateFormMode = null;
                dateFormError = "";
                renderDateWorkspace();
                break;

            case "date-close":
                submitDayAction("closeScheduledDay");
                break;

            case "date-reopen":
                submitDayAction("reopenScheduledDay");
                break;

        }
    }

    async function handleChange(event) {
        if (event.target.id !== "schedule-date") return;
        selectedDate = event.target.value;
        selectedDateSession = null; selectedDeleteSessionId = null; dateFormMode = null;
        dateFormError = ""; dateInfoError = ""; dateInfoRequestId++; isLoadingTrainers = false;
        syncSelectedDateFromCache();
        isDateInfoLoading = !monthSessionCache.has(getSelectedMonthKey());
        renderDateWorkspace();
        await loadDateSessions();
    }

    async function handleSubmit(event) {
        const form = event.target;
        if (form.id === "date-add-form" || form.id === "date-session-edit-form") {
            event.preventDefault(); await handleDateSessionFormSubmit(form); return;
        }
        if (form.id === "date-session-delete-form") {
            event.preventDefault(); await handleDateSessionDeleteSubmit(form); return;
        }
        if (form.id !== "weekday-form") return;

        event.preventDefault();

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        const sessionRows = [
            ...root.querySelectorAll(".schedule-session-editor")
        ];

        const updatedSessions = sessionRows.map(row => ({
            title: row.querySelector('[name="title"]').value.trim(),
            startTime: row.querySelector('[name="startTime"]').value,
            endTime: row.querySelector('[name="endTime"]').value,
            trainerId: row.querySelector('[name="trainerId"]').value,
            bookingMode: row.querySelector('[name="bookingMode"]').value,
            cost: row.querySelector('[name="cost"]').value
        }));

        // Validate required fields.
        if (updatedSessions.some(session =>
            !session.title ||
            !session.startTime ||
            !session.endTime ||
            !session.trainerId ||
            session.cost.trim() === "" ||
            !Number.isFinite(Number(session.cost)) ||
            Number(session.cost) < 0
        )) {
            alert("Please complete all session fields with a valid cost.");
            return;
        }

        // Validate time ranges.
        if (updatedSessions.some(session =>
            session.startTime >= session.endTime
        )) {
            alert(
                "The ending time must be later than the starting time."
            );
            return;
        }

        // Validate overlapping sessions for the same trainer.
        for (let i = 0; i < updatedSessions.length; i++) {
            for (let j = i + 1; j < updatedSessions.length; j++) {
                const first = updatedSessions[i];
                const second = updatedSessions[j];

                if (
                    first.trainerId === second.trainerId &&
                    first.startTime === second.endTime &&
                    second.startTime === first.endTime
                ) {
                    const trainer = trainers.find(
                        item => item.id === first.trainerId
                    );

                    alert(
                        `Overlapping sessions found for ${trainer?.name || "this trainer"}.`
                    );

                    return;
                }
            }
        }

        updatedSessions.sort((a, b) =>
            a.startTime.localeCompare(b.startTime)
        );

        const token = getSessionToken();

        if (!token) {
            alert("Your session has expired. Please sign in again.");
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Saving...";

        try {
            const response = await apiRequest({
                action: "saveWeeklyTimetable",
                token,
                weekday: selectedWeekday.toUpperCase(),

                // Backend expects snake_case properties.
                sessions: updatedSessions.map(session => ({
                    title: session.title,
                    start_time: session.startTime,
                    end_time: session.endTime,
                    trainer_id: session.trainerId,
                    booking_mode: session.bookingMode,
                    cost: Number(session.cost)
                }))
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message ||
                    "Unable to save the timetable."
                );
            }

            // Update local cache only after successful backend save.
            weeklyTimetable[selectedWeekday] = updatedSessions;

            const effectiveDate = response.data?.effectiveFrom;

            navigate("weekly");

            alert(
                effectiveDate
                    ? `Timetable saved. Changes take effect from ${formatDate(effectiveDate)}.`
                    : "Timetable saved successfully."
            );

        } catch (error) {
            console.error("Weekly timetable save failed:", error);

            alert(
                error.message ||
                "Unable to save the timetable. Please try again."
            );

            submitButton.disabled = false;
            submitButton.textContent = "Save Changes";
        }
    }

    async function handleDateSessionFormSubmit(form) {
        if (isSavingDateAction) return;

        const formData = new FormData(form);

        const title = String(formData.get("title") || "").trim();
        const startTime = String(formData.get("startTime") || "");
        const endTime = String(formData.get("endTime") || "");
        const trainerId = String(formData.get("trainerId") || "");
        const bookingMode = String(formData.get("bookingMode") || "");
        const costValue = String(formData.get("cost") ?? "").trim();

        const cost = Number(costValue);
        const isEdit = dateFormMode === "edit";

        // Preserve the values currently in the form. Rendering the workspace
        // after a validation/API error must not reset the user's input.
        selectedDateSession = {
            ...(selectedDateSession || {}),
            title,
            start_time: startTime,
            end_time: endTime,
            trainer_id: trainerId,
            booking_mode: bookingMode,
            cost: costValue === "" ? "" : cost
        };

        if (!title) {
            dateFormError = "Please enter a session title.";
            renderDateWorkspace();
            return;
        }

        if (!trainerId) {
            dateFormError = "Please select a trainer.";
            renderDateWorkspace();
            return;
        }

        if (!startTime || !endTime || startTime >= endTime) {
            dateFormError = "Please enter a valid session time.";
            renderDateWorkspace();
            return;
        }

        if (!bookingMode) {
            dateFormError = "Please select a booking mode.";
            renderDateWorkspace();
            return;
        }

        if (costValue === "" || !Number.isFinite(cost) || cost < 0) {
            dateFormError = "Please enter a valid session cost.";
            renderDateWorkspace();
            return;
        }

        const session = {
            title,
            start_time: startTime,
            end_time: endTime,
            trainer_id: trainerId,
            booking_mode: bookingMode,
            cost
        };

        const token = getSessionToken();

        if (!token) {
            dateFormError = "Your session has expired. Please sign in again.";
            renderDateWorkspace();
            return;
        }

        // Update the existing button in place. Do not rerender the workspace
        // here, because that would destroy the form and its current values.
        isSavingDateAction = true;
        dateFormError = "";

        const submitButton = form.querySelector('button[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = isEdit
                ? "Saving Changes..."
                : "Adding Session...";
        }

        try {
            const payload = isEdit
                ? {
                    action: "modifyScheduledSession",
                    token,
                    date: selectedDate,
                    sessionId: selectedDateSession.id ?? selectedDateSession.session_id,
                    updates: session
                }
                : {
                    action: "addExtraSession",
                    token,
                    date: selectedDate,
                    session
                };

            const response = await apiRequest(payload);

            if (!response || response.success !== true) {
                throw new Error(
                    response?.error?.message ||
                    response?.message ||
                    "Unable to save the session."
                );
            }

            dateFormMode = null;
            selectedDateSession = null;
            dateFormError = "";

            invalidateSelectedMonthCache();
            await loadDateSessions(true);

        } catch (error) {
            console.error("Date session save failed:", error);

            dateFormError =
                error.message || "Unable to save the session.";

        } finally {
            isSavingDateAction = false;
            renderDateWorkspace();
        }
    }

    async function handleDateSessionDeleteSubmit(form) {
        if (isSavingDateAction || !selectedDeleteSessionId) return;

        const formData = new FormData(form);

        // Optional. An empty reason is perfectly valid.
        const reason = String(formData.get("reason") || "").trim();

        isSavingDateAction = true;

        try {
            const response = await apiRequest({
                action: "removeScheduledSession",
                token: getSessionToken(),
                date: selectedDate,
                sessionId: selectedDeleteSessionId,
                reason
            });

            if (!response || response.success !== true) {
                throw new Error(
                    response?.error?.message || response?.message || "Unable to remove the session."
                );
            }

            selectedDeleteSessionId = null;

            invalidateSelectedMonthCache();
            await loadDateSessions(true);

        } catch (error) {
            console.error("Date session removal failed:", error);

            dateFormError =
                error.message || "Unable to remove the session.";

        } finally {
            isSavingDateAction = false;
            renderDateWorkspace();
        }
    }

    function addWeekdaySession() {
        const list = root.querySelector("#weekday-session-list");

        if (!list) return;

        // Remove the empty state if this is the first session.
        list.querySelector(".schedule-empty")?.remove();

        const wrapper = document.createElement("div");

        wrapper.innerHTML = renderSessionEditor({
            title: "Individual Session",
            startTime: "09:30",
            endTime: "11:00",
            trainerId: trainers[0]?.trainer_id || "",
            bookingMode: "INSTANT",
            cost: 0
        }, 0);

        const newCard = wrapper.firstElementChild;

        // Insert at the beginning so the change is immediately visible.
        list.prepend(newCard);

        // Renumber all cards and update their remove-button indexes.
        const rows = list.querySelectorAll(".schedule-session-editor");

        rows.forEach((row, index) => {
            row.querySelector(
                ".schedule-session-editor-top strong"
            ).textContent = `Session ${index + 1}`;

            row.querySelector(
                '[data-action="remove-session"]'
            ).dataset.index = index;
        });

        // Briefly highlight the newly added card.
        newCard.classList.add("schedule-session-new");

        // Bring it into view and focus its title field.
        newCard.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        newCard.querySelector('[name="title"]')?.focus();

        // Remove the highlight after the animation.
        setTimeout(() => {
            newCard.classList.remove("schedule-session-new");
        }, 1400);
    }

    function removeWeekdaySession(index) {
        const rows = root.querySelectorAll(".schedule-session-editor");
        rows[index]?.remove();

        const list = root.querySelector("#weekday-session-list");
        const remaining = list.querySelectorAll(".schedule-session-editor");

        if (!remaining.length) {
            list.innerHTML = `
                <div class="schedule-empty">
                    No sessions configured for ${selectedWeekday}.
                </div>
            `;
            return;
        }

        // Renumber the visible session labels.
        remaining.forEach((row, i) => {
            row.querySelector(".schedule-session-editor-top strong").textContent =
                `Session ${i + 1}`;

            row.querySelector('[data-action="remove-session"]').dataset.index = i;
        });
    }

    function getSelectedMonthKey() {
        return selectedDate ? selectedDate.slice(0, 7) : "";
    }

    function getSelectedMonthRange() {
        const [year, month] = selectedDate.split("-").map(Number);
        const lastDay = new Date(year, month, 0).getDate();
        return {
            startDate: `${year}-${String(month).padStart(2, "0")}-01`,
            endDate: `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`
        };
    }

    function getSelectedDayFromCache() {
        const monthData = monthSessionCache.get(getSelectedMonthKey());
        return monthData?.get(selectedDate) || null;
    }

    function syncSelectedDateFromCache() {
        const day = getSelectedDayFromCache();

        dateSessions = (day?.sessions || []).filter(
            session => String(session.status || "").toUpperCase() === "AVAILABLE"
        );

        if (day) {
            isDateClosed = Boolean(day.isClosed);
            knownDateClosedStates.set(selectedDate, isDateClosed);
        } else {
            isDateClosed = knownDateClosedStates.get(selectedDate) || false;
        }
    }

    function invalidateSelectedMonthCache() {
        const key = getSelectedMonthKey();
        if (key) monthSessionCache.delete(key);
    }

    async function ensureTrainersLoaded() {
        if (trainers.length) return;

        const data = await getActiveTrainers();
        trainers = data || [];

    }

    async function loadDateSessions(force = false) {
        if (!selectedDate || currentScreen !== "specific-date") {
            return false;
        }

        const requestedDate = selectedDate;
        const monthKey = getSelectedMonthKey();
        const requestId = ++dateInfoRequestId;

        if (!force && monthSessionCache.has(monthKey)) {
            syncSelectedDateFromCache();

            isDateInfoLoading = false;
            dateInfoError = "";

            renderDateWorkspace();
            return true;
        }

        isDateInfoLoading = true;
        dateInfoError = "";

        renderDateWorkspace();

        try {
            const token = getSessionToken();

            if (!token) {
                throw new Error(
                    "Your session has expired. Please sign in again."
                );
            }

            const { startDate, endDate } = getSelectedMonthRange();

            const response = await apiRequest({
                action: "getStaffCalendarAvailability",
                token,
                startDate,
                endDate
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message ||
                    "Unable to load this month's sessions."
                );
            }

            // Ignore responses belonging to an earlier date/month.
            if (
                requestId !== dateInfoRequestId ||
                requestedDate !== selectedDate ||
                currentScreen !== "specific-date"
            ) {
                return false;
            }

            const days = Array.isArray(response.data?.days)
                ? response.data.days
                : [];

            const monthData = new Map();

            days.forEach(day => {
                const isClosed = Boolean(day.isClosed);

                knownDateClosedStates.set(day.date, isClosed);

                monthData.set(day.date, {
                    isClosed,
                    sessions: Array.isArray(day.sessions)
                        ? day.sessions.filter(
                            session => String(session.status || "").toUpperCase() === "AVAILABLE"
                        )
                        : []
                });
            });

            monthSessionCache.set(monthKey, monthData);

            syncSelectedDateFromCache();

            isDateInfoLoading = false;
            dateInfoError = "";

            renderDateWorkspace();

            return true;

        } catch (error) {
            if (
                requestId !== dateInfoRequestId ||
                requestedDate !== selectedDate
            ) {
                return false;
            }

            console.error("Monthly date sessions load failed:", error);

            isDateInfoLoading = false;
            dateInfoError = error.message ||
                "Unable to load this month's sessions.";

            renderDateWorkspace();

            return false;
        }
    }

    function renderDateWorkspace() {
        const container = root.querySelector(
            "#schedule-date-workspace-content"
        );

        if (!container) return;

        if (isDateInfoLoading) {
            renderDateWorkspaceSkeleton(container);
            return;
        }

        if (dateInfoError) {
            container.innerHTML = `
            <div class="schedule-message schedule-error">
                <p>${escapeHtml(dateInfoError)}</p>

                <button type="button"
                        class="button button-light"
                        data-action="retry-date-info">
                    Try again
                </button>
            </div>
        `;
            return;
        }

        const activeSessions = dateSessions.filter(
            session => String(session.status || "").toUpperCase() === "AVAILABLE"
        );

        const sessionCount = activeSessions.length;

        container.innerHTML = `
        <div class="schedule-date-summary">
            <div class="schedule-date-summary-info">
                <div class="schedule-date-status-row">
                    <span class="schedule-date-status ${isDateClosed ? "is-closed" : "is-open"
            }">
                        ${isDateClosed ? "Day closed" : "Day open"}
                    </span>

                    <span class="schedule-date-session-count">
                        ${sessionCount}
                        ${sessionCount === 1 ? "session" : "sessions"}
                    </span>
                </div>

                <h3>${escapeHtml(formatDate(selectedDate))}</h3>

                <p>
                    ${isDateClosed
                ? "This date is closed. Reopen it to make changes."
                : "Manage the sessions scheduled for this date."
            }
                </p>
            </div>

            <div class="schedule-date-day-actions">
                ${isDateClosed
                ? `
                        <button type="button"
                                class="button button-primary"
                                data-action="date-reopen"
                                ${isSavingDateAction ? "disabled" : ""}>
                            Reopen Day
                        </button>
                    `
                : `
                        <button type="button"
                                class="button button-outline"
                                data-action="date-close"
                                ${isSavingDateAction ? "disabled" : ""}>
                            Close Day
                        </button>
                    `
            }
            </div>
        </div>

        ${isDateClosed ? `
            <div class="schedule-date-closed-notice">
                This day is closed. Existing sessions are shown below,
                but session changes are disabled until the day is reopened.
            </div>
        ` : ""}

        <div class="schedule-date-session-section">
            <div class="schedule-date-section-header">
                <div>
                    <h3>Scheduled Sessions</h3>
                    <p>Sessions configured for this date.</p>
                </div>

                <button type="button"
                        class="button button-primary"
                        data-action="add-date-session"
                        ${isDateClosed || isSavingDateAction ? "disabled" : ""}>
                    + Add Session
                </button>
            </div>

            <div id="schedule-date-form-container"></div>

            <div class="schedule-date-session-list">
                ${activeSessions.length
                ? activeSessions.map(renderDateSessionCard).join("")
                : `
                        <div class="schedule-date-empty">
                            <h4>No sessions scheduled</h4>
                            <p>Add a session for this date, or check the weekly timetable.</p>
                        </div>
                    `
            }
            </div>
        </div>
    `;
        renderDateSessionForm();
    }

    async function openDateSessionForm(mode, sessionId = null) {
        if (isDateClosed || isSavingDateAction) return;
        const session = mode === "edit" ? dateSessions.find(item => String(item.id ?? item.session_id) === String(sessionId)) : null;
        if (mode === "edit" && (!session || !session.canModify)) return;
        selectedDateSession = session; selectedDeleteSessionId = null; dateFormMode = mode;
        dateFormError = ""; isLoadingTrainers = true; renderDateWorkspace();
        const requestedDate = selectedDate;
        try { await ensureTrainersLoaded(); }
        catch (error) { dateFormError = error.message || "Unable to load active trainers."; }
        finally {
            if (currentScreen === "specific-date" && selectedDate === requestedDate) {
                isLoadingTrainers = false; renderDateWorkspace();
            }
        }
    }

    function renderDateSessionForm() {
        if (!dateFormMode) return;

        let container;

        if (dateFormMode === "edit" && selectedDateSession) {
            const sessionId = String(
                selectedDateSession.id ?? selectedDateSession.session_id
            );

            const card = [
                ...root.querySelectorAll(".schedule-date-session-card")
            ].find(item => item.dataset.sessionId === sessionId);

            container = card?.querySelector(".schedule-date-inline-edit");
        } else {
            container = root.querySelector("#schedule-date-form-container");
        }

        if (!container) return;

        if (isLoadingTrainers) {
            container.innerHTML = `
                <div class="schedule-date-form-skeleton">
                    <div class="schedule-skeleton-line is-wide"></div>
                    <div class="schedule-date-skeleton-grid">
                        ${[1, 2, 3, 4].map(() => `
                            <div class="schedule-date-skeleton-card">
                                <div class="schedule-skeleton-line"></div>
                                <div class="schedule-skeleton-line is-short"></div>
                            </div>
                        `).join("")}
                    </div>
                </div>
            `;
            return;
        }

        if (!trainers.length) {
            container.innerHTML = `
                <div class="schedule-message schedule-error">
                    <p>${escapeHtml(
                dateFormError || "No active trainers are available."
            )}</p>
                    <button type="button"
                            class="button button-light"
                            data-action="retry-date-trainers">
                        Try again
                    </button>
                </div>
            `;
            return;
        }

        const session = selectedDateSession || {
            title: "Individual Session",
            start_time: "09:30",
            end_time: "11:00",
            trainer_id: trainers[0]?.trainer_id || "",
            booking_mode: "INSTANT",
            cost: 0
        };

        const trainerOptions = trainers.map(trainer => `
            <option value="${escapeHtml(trainer.trainer_id)}"
                ${String(session.trainer_id) === String(trainer.trainer_id)
                ? "selected"
                : ""}
            >
                ${escapeHtml(trainer.name)}
            </option>
        `).join("");

        const isEdit = dateFormMode === "edit";

        container.innerHTML = `
            <div class="schedule-date-form-panel">
                <div class="schedule-date-form-header">
                    <h3>${isEdit ? "Modify session" : "Add session"}</h3>
                </div>

                <form id="${isEdit ? "date-session-edit-form" : "date-add-form"}">
                    <div class="schedule-date-form-grid">
                        <label class="schedule-date-form-field">
                            <span>Session title</span>
                            <input name="title"
                                   maxlength="100"
                                   required
                                   value="${escapeHtml(session.title || "")}">
                        </label>

                        <label class="schedule-date-form-field">
                            <span>Trainer</span>
                            <select name="trainerId" required>
                                <option value="">Select trainer</option>
                                ${trainerOptions}
                            </select>
                        </label>

                        <label class="schedule-date-form-field">
                            <span>Starting time</span>
                            <input type="time"
                                   name="startTime"
                                   required
                                   value="${escapeHtml(session.start_time || "")}">
                        </label>

                        <label class="schedule-date-form-field">
                            <span>Ending time</span>
                            <input type="time"
                                   name="endTime"
                                   required
                                   value="${escapeHtml(session.end_time || "")}">
                        </label>

                        <label class="schedule-date-form-field">
                            <span>Session cost (₹)</span>
                            <input type="number"
                                   name="cost"
                                   min="0"
                                   step="1"
                                   required
                                   value="${session.cost ?? 0}">
                        </label>

                        <label class="schedule-date-form-field">
                            <span>Booking type</span>
                            <select name="bookingMode">
                                <option value="INSTANT"
                                    ${session.booking_mode === "INSTANT" ? "selected" : ""}>
                                    Instant booking
                                </option>
                                <option value="APPROVAL_REQUIRED"
                                    ${session.booking_mode === "APPROVAL_REQUIRED" ? "selected" : ""}>
                                    Requires approval
                                </option>
                            </select>
                        </label>
                    </div>

                    ${dateFormError ? `
                        <p class="schedule-date-form-error">
                            ${escapeHtml(dateFormError)}
                        </p>
                    ` : ""}

                    <div class="schedule-form-actions">
                        <button type="button"
                                class="button button-outline"
                                data-action="cancel-date-form"
                                ${isSavingDateAction ? "disabled" : ""}>
                            Cancel
                        </button>

                        <button type="submit"
                                class="button button-primary"
                                ${isSavingDateAction ? "disabled" : ""}>
                            ${isSavingDateAction
                ? (isEdit ? "Saving Changes..." : "Adding Session...")
                : (isEdit ? "Save Changes" : "Add Session")}
                        </button>
                    </div>
                </form>
            </div>
        `;
    }

    function renderDateSessionCard(session) {
        const sessionId = String(session.id ?? session.session_id);

        const isEditing =
            dateFormMode === "edit" &&
            selectedDateSession &&
            String(selectedDateSession.id ?? selectedDateSession.session_id) === sessionId;

        if (isEditing) {
            return `
                <article class="schedule-date-session-card is-editing"
                         data-session-id="${escapeHtml(sessionId)}">
                    <div class="schedule-date-inline-edit"></div>
                </article>
            `;
        }

        const trainerName =
            session.trainer_name ||
            trainers.find(item =>
                String(item.trainer_id) === String(session.trainer_id)
            )?.name ||
            "Unknown trainer";

        const canModify = Boolean(session.canModify) && !isDateClosed;

        const isDeleting =
            String(selectedDeleteSessionId) === sessionId;

        const cost = Number(session.cost || 0);

        const bookingModeLabel =
            session.booking_mode === "APPROVAL_REQUIRED"
                ? "Requires approval"
                : "Instant booking";

        return `
            <article class="schedule-date-session-card"
                     data-session-id="${escapeHtml(sessionId)}">

                <div class="schedule-date-session-main">
                    <div class="schedule-date-session-heading">
                        <div>
                            <h4>${escapeHtml(session.title || "Untitled session")}</h4>
                            <span class="schedule-date-session-time">
                                ${formatTime(session.start_time)}
                                – ${formatTime(session.end_time)}
                            </span>
                        </div>

                        <span class="schedule-session-status is-active">
                            Available
                        </span>
                    </div>

                    <div class="schedule-date-session-meta">
                        <span>
                            <strong>Trainer</strong>
                            ${escapeHtml(trainerName)}
                        </span>

                        <span>
                            <strong>Booking</strong>
                            ${escapeHtml(bookingModeLabel)}
                        </span>

                        <span>
                            <strong>Cost</strong>
                            ₹${cost.toLocaleString("en-IN")}
                        </span>
                    </div>
                </div>

                <div class="schedule-date-session-actions">
                    <button type="button"
                            class="button button-outline"
                            data-action="edit-date-session"
                            data-session-id="${escapeHtml(sessionId)}"
                            ${!canModify || isSavingDateAction ? "disabled" : ""}>
                        Modify
                    </button>

                    <button type="button"
                            class="button button-danger-outline"
                            data-action="delete-date-session"
                            data-session-id="${escapeHtml(sessionId)}"
                            ${!canModify || isSavingDateAction ? "disabled" : ""}>
                        Remove
                    </button>
                </div>

                ${isDeleting ? `
                    <div class="schedule-date-delete-confirmation">
                        <p>Remove this session from the selected date?</p>

                        ${dateFormError ? `
                            <p class="schedule-date-form-error">
                                ${escapeHtml(dateFormError)}
                            </p>
                        ` : ""}

                        <form id="date-session-delete-form"
                              data-session-id="${escapeHtml(sessionId)}">

                            <label class="schedule-date-form-field">
                                <span>Reason (optional)</span>
                                <textarea name="reason"
                                          rows="2"
                                          maxlength="300"
                                          placeholder="You can leave this blank."></textarea>
                            </label>

                            <div class="schedule-form-actions">
                                <button type="button"
                                        class="button button-outline"
                                        data-action="cancel-delete-date-session"
                                        ${isSavingDateAction ? "disabled" : ""}>
                                    Cancel
                                </button>

                                <button type="submit"
                                        class="button button-danger"
                                        ${isSavingDateAction ? "disabled" : ""}>
                                    ${isSavingDateAction ? "Removing..." : "Confirm Remove"}
                                </button>
                            </div>
                        </form>
                    </div>
                ` : ""}
            </article>
        `;
    }

    function renderDateWorkspaceSkeleton(container) {
        container.innerHTML = `
        <div class="schedule-date-summary schedule-skeleton-card">
            <div class="schedule-skeleton-line is-wide"></div>
            <div class="schedule-skeleton-line"></div>
            <div class="schedule-skeleton-line is-short"></div>
        </div>

        <div class="schedule-date-session-section">
            <div class="schedule-date-section-header">
                <div>
                    <div class="schedule-skeleton-line is-wide"></div>
                    <div class="schedule-skeleton-line is-short"></div>
                </div>
            </div>

            <div class="schedule-date-skeleton-grid">
                ${[1, 2, 3].map(() => `
                    <div class="schedule-date-skeleton-card">
                        <div class="schedule-skeleton-line is-wide"></div>
                        <div class="schedule-skeleton-line"></div>
                        <div class="schedule-skeleton-line is-short"></div>
                    </div>
                `).join("")}
            </div>
        </div>
    `;
    }

    async function submitDayAction(action) {
        if (!selectedDate || isDateInfoLoading || isSavingDateAction) return;
        const isClosing = action === "closeScheduledDay";
        const verb = isClosing ? "close" : "reopen";
        if (!window.confirm(`Are you sure you want to ${verb} ${formatDate(selectedDate)}?`)) return;
        const token = getSessionToken();
        if (!token) { alert("Your session has expired. Please sign in again."); return; }
        const reason = isClosing ? (window.prompt("Reason for closing this day (optional):") || "").trim() : "";
        isSavingDateAction = true; renderDateWorkspace();
        try {
            const response = await apiRequest({ action, token, date: selectedDate, ...(isClosing ? { reason } : {}) });
            if (!response.success) throw new Error(response.error?.message || `Unable to ${verb} day.`);
            invalidateSelectedMonthCache();
            await loadDateSessions(true);
        } catch (error) {
            console.error(`Unable to ${verb} day:`, error);
            alert(error.message || `Unable to ${verb} day.`);
        } finally { isSavingDateAction = false; renderDateWorkspace(); }
    }

    function formatTime(time) {
        if (!time) return "";

        const [hour, minute] = time.split(":").map(Number);
        const suffix = hour >= 12 ? "PM" : "AM";
        const displayHour = hour % 12 || 12;

        return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
    }

    function formatDate(dateString) {
        return new Date(`${dateString}T00:00:00`).toLocaleDateString(
            undefined,
            { day: "numeric", month: "long", year: "numeric" }
        );
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    return {
        restore(screen) {
            const allowedScreens = [
                "overview",
                "weekly",
                "weekday-editor",
                "specific-date"
            ];

            const targetScreen = allowedScreens.includes(screen)
                ? screen
                : "overview";

            navigate(targetScreen, {
                fromHistory: true
            });
        }
    };
}

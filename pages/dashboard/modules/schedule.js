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


export function initSchedule(root) {
    if (!root) return;

    let currentScreen = "overview";
    let weeklyTimetable = null;
    let trainers = [];
    let selectedWeekday = null;
    let selectedDate = "";
    let selectedDateAction = null;
    let dateSessions = [];
    let selectedDateSession = null;
    let isLoadingDateSessions = false;
    let isDateClosed = false;
    let isDateInfoLoading = false;
    let dateInfoRequestId = 0;
    let monthSessionCache = new Map();
    let knownDateClosedStates = new Map();
    let isSessionsExpanded = false;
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

    function navigate(screen) {
        currentScreen = screen;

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

        const todayString = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        selectedDate ||= todayString;

        dateInfoRequestId++;

        selectedDateAction = null;
        selectedDateSession = null;
        selectedDeleteSessionId = null;
        dateFormMode = null;
        dateFormError = "";

        isDateInfoLoading = false;
        isLoadingDateSessions = false;

        syncSelectedDateFromCache();

        root.innerHTML = `
        <div class="schedule-module">
            <button class="schedule-back-button"
                    data-action="back-overview">
                ← Back to Schedule
            </button>

            <div class="schedule-heading">
                <div>
                    <h2>Specific Date</h2>
                    <p>Manage sessions for an individual date without changing the weekly timetable.</p>
                </div>
            </div>

            <div class="schedule-date-workspace">
                <div class="schedule-date-toolbar">
                    <label class="schedule-field schedule-date-picker-field">
                        <span>Select date</span>
                        <input type="date"
                               id="schedule-date"
                               value="${selectedDate}"
                               min="${todayString}">
                    </label>
                </div>

                <div id="schedule-date-workspace-content"></div>
            </div>
        </div>
    `;

        renderDateWorkspace();

        if (!monthSessionCache.has(getSelectedMonthKey())) {
            await loadDateSessions();
        }
    }

    function handleClick(event) {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        const action = button.dataset.action;

        switch (action) {
            case "open-weekly":
                navigate("weekly");
                break;

            case "open-specific-date":
                navigate("specific-date");
                break;

            case "back-overview":
                navigate("overview");
                break;

            case "back-weekly":
                navigate("weekly");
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

            case "date-add":
                setDateAction("ADD_SESSION");
                break;

            case "date-view":
                setDateAction("VIEW_SESSIONS");
                break;

            case "date-modify":
                setDateAction("MODIFY_SESSIONS");
                break;

            case "edit-date-session":
                openDateSessionEditorWithTrainers(button.dataset.sessionId);
                break;

            case "back-date-sessions":
                selectedDateSession = null;
                renderDateSessionList();
                break;

            case "date-close":
                setDateAction("CLOSE_DAY");
                break;

            case "date-reopen":
                setDateAction("REOPEN_DAY");
                break;

            case "confirm-close-day":
                submitDayAction("closeScheduledDay", button);
                break;

            case "confirm-reopen-day":
                submitDayAction("reopenScheduledDay", button);
                break;

            case "retry-add-trainers":
                loadAddSessionForm();
                break;

            case "retry-date-info":
                loadDateSessions(true);
                break;

            case "back-specific-date":
                setDateAction(null);
                break;

            case "edit-date-session": {
                const sessionId = String(button.dataset.sessionId);

                const session = dateSessions.find(
                    item => String(item.id) === sessionId
                );

                if (!session || !session.canModify || isDateClosed) return;

                selectedDateSession = session;
                selectedDeleteSessionId = null;
                dateFormError = "";
                dateFormMode = "edit";

                renderSpecificDateWorkspace();

                ensureTrainersLoaded().then(() => {
                    renderSpecificDateWorkspace();
                });

                break;
            }

            case "delete-date-session": {
                const sessionId = String(button.dataset.sessionId);

                const session = dateSessions.find(
                    item => String(item.id) === sessionId
                );

                if (!session || !session.canModify || isDateClosed) return;

                selectedDateSession = null;
                selectedDeleteSessionId = sessionId;
                dateFormError = "";

                renderSpecificDateWorkspace();

                break;
            }

            case "cancel-delete-date-session": {
                selectedDeleteSessionId = null;
                dateFormError = "";

                renderSpecificDateWorkspace();

                break;
            }

            case "add-date-session": {
                if (isDateClosed) return;

                selectedDateSession = null;
                selectedDeleteSessionId = null;
                dateFormError = "";
                dateFormMode = "add";

                renderSpecificDateWorkspace();

                ensureTrainersLoaded().then(() => {
                    renderSpecificDateWorkspace();
                });

                break;
            }

            case "cancel-date-form": {
                selectedDateSession = null;
                dateFormMode = null;
                dateFormError = "";

                renderSpecificDateWorkspace();

                break;
            }
        }
    }

    async function handleChange(event) {
        if (event.target.id !== "schedule-date") return;

        selectedDate = event.target.value;

        selectedDateSession = null;
        selectedDeleteSessionId = null;
        dateFormMode = null;
        dateFormError = "";

        // Invalidate any request for the previous month.
        dateInfoRequestId++;

        isDateInfoLoading = false;
        isLoadingDateSessions = false;
        dateInfoError = "";

        syncSelectedDateFromCache();

        renderDateWorkspace();

        await loadDateSessions();
    }

    async function handleAddExtraSessionSubmit(event) {
        event.preventDefault();

        const form = event.target;
        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        const session = {
            title: form.querySelector('[name="title"]').value.trim(),
            start_time: form.querySelector('[name="startTime"]').value,
            end_time: form.querySelector('[name="endTime"]').value,
            trainer_id: form.querySelector('[name="trainerId"]').value,
            booking_mode: form.querySelector('[name="bookingMode"]').value
        };

        if (
            !selectedDate ||
            !session.title ||
            !session.start_time ||
            !session.end_time ||
            !session.trainer_id
        ) {
            alert("Please complete all session fields.");
            return;
        }

        if (session.start_time >= session.end_time) {
            alert("The ending time must be later than the starting time.");
            return;
        }

        const token = getSessionToken();

        if (!token) {
            alert("Your session has expired. Please sign in again.");
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Saving...";

        try {
            const response = await apiRequest({
                action: "addExtraSession",
                token,
                date: selectedDate,
                session
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message ||
                    "Unable to add the extra session."
                );
            }

            invalidateSelectedMonthCache();

            form.innerHTML = `
            <div class="schedule-message schedule-success">
                <h3>Session added successfully</h3>
                <p>
                    ${escapeHtml(session.title)}
                    has been scheduled for
                    ${formatDate(selectedDate)}.
                </p>
                <p>
                    ${formatTime(session.start_time)}
                    –
                    ${formatTime(session.end_time)}                
                </p>
                <button type="button"
                        class="button button-primary"
                        data-action="back-specific-date">
                    Done
                </button>
            </div>
        `;

        } catch (error) {
            console.error("Extra session creation failed:", error);

            alert(
                error.message ||
                "Unable to add the extra session. Please try again."
            );

            submitButton.disabled = false;
            submitButton.textContent = "Add Session";
        }
    }

    async function saveDateSession(form) {
        if (!selectedDateSession) {
            alert("No session is selected. Please select a session again.");
            return;
        }

        const submitButton = form.querySelector('button[type="submit"]');

        const session = {
            title: form.querySelector('[name="title"]').value.trim(),
            start_time: form.querySelector('[name="startTime"]').value,
            end_time: form.querySelector('[name="endTime"]').value,
            trainer_id: form.querySelector('[name="trainerId"]').value,
            booking_mode: form.querySelector('[name="bookingMode"]').value
        };

        if (
            !session.title ||
            !session.start_time ||
            !session.end_time ||
            !session.trainer_id
        ) {
            alert("Please complete all session fields.");
            return;
        }

        if (session.start_time >= session.end_time) {
            alert("The ending time must be later than the starting time.");
            return;
        }

        const token = getSessionToken();

        if (!token) {
            alert("Your session has expired. Please sign in again.");
            return;
        }

        // Prevent duplicate submissions.
        if (submitButton.disabled) return;

        const originalButtonText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = "Saving...";

        try {
            const response = await apiRequest({
                action: "modifyScheduledSession",
                token,
                date: selectedDate,
                sessionId: selectedDateSession.session_id,
                session
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message || "Unable to modify the session."
                );
            }

            selectedDateSession = null;
            invalidateSelectedMonthCache();

            alert("Session updated successfully.");
            await loadDateSessions(true);


        } catch (error) {
            console.error("Session modification failed:", error);

            alert(
                error.message ||
                "Unable to modify the session. Please try again."
            );

            // Restore the button so the user can retry.
            submitButton.disabled = false;
            submitButton.textContent = originalButtonText;
        }
    }

    async function handleSubmit(event) {
        const form = event.target;

        if (form.id === "date-add-form") {
            await handleAddExtraSessionSubmit(event);
            return;
        }

        if (form.id === "date-session-edit-form") {
            event.preventDefault();
            await saveDateSession(event.target);
            return;
        }

        if (
            event.target.id === "date-add-form" ||
            event.target.id === "date-session-edit-form"
        ) {
            event.preventDefault();
            handleDateSessionFormSubmit(event.target);
            return;
        }

        if (event.target.id === "date-session-delete-form") {
            event.preventDefault();
            handleDateSessionDeleteSubmit(event.target);
            return;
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

        if (!title) {
            dateFormError = "Please enter a session title.";
            renderSpecificDateWorkspace();
            return;
        }

        if (!trainerId) {
            dateFormError = "Please select a trainer.";
            renderSpecificDateWorkspace();
            return;
        }

        if (!startTime || !endTime || startTime >= endTime) {
            dateFormError = "Please enter a valid session time.";
            renderSpecificDateWorkspace();
            return;
        }

        if (!bookingMode) {
            dateFormError = "Please select a booking mode.";
            renderSpecificDateWorkspace();
            return;
        }

        if (costValue === "" || !Number.isFinite(cost) || cost < 0) {
            dateFormError = "Please enter a valid session cost.";
            renderSpecificDateWorkspace();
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

        const isEdit = Boolean(selectedDateSession);

        isSavingDateAction = true;
        dateFormError = "";
        renderSpecificDateWorkspace();

        try {
            const payload = isEdit
                ? {
                    action: "modifyScheduledSession",
                    token: getSessionToken(),
                    date: selectedDate,
                    sessionId: selectedDateSession.id,
                    updates: session
                }
                : {
                    action: "addExtraSession",
                    token: getSessionToken(),
                    date: selectedDate,
                    session
                };

            const response = await apiRequest(payload);

            if (!response || response.success !== true) {
                throw new Error(
                    response?.message || "Unable to save the session."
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

            renderSpecificDateWorkspace();

        } finally {
            isSavingDateAction = false;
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
                    response?.message || "Unable to remove the session."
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
            renderSpecificDateWorkspace();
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
        dateSessions = day?.sessions || [];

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
            isLoadingDateSessions = false;
            dateInfoError = "";

            renderDateWorkspace();
            return true;
        }

        isDateInfoLoading = true;
        isLoadingDateSessions = true;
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
                        ? day.sessions
                        : []
                });
            });

            monthSessionCache.set(monthKey, monthData);

            syncSelectedDateFromCache();

            isDateInfoLoading = false;
            isLoadingDateSessions = false;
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
            isLoadingDateSessions = false;
            dateInfoError = error.message ||
                "Unable to load this month's sessions.";

            renderDateWorkspace();

            return false;
        }
    }

    function getDateActionButton(action) {
        const actions = {
            VIEW_SESSIONS: "date-view",
            ADD_SESSION: "date-add",
            MODIFY_SESSIONS: "date-modify",
            CLOSE_DAY: "date-close",
            REOPEN_DAY: "date-reopen"
        };

        return actions[action] || "";
    }

    function getActiveDateActionPanel() {
        if (!selectedDateAction) return null;

        return root.querySelector(
            `[data-panel-for="${selectedDateAction}"]`
        );
    }

    function updateAccordionVisibility() {
        const actions = [
            "VIEW_SESSIONS",
            "ADD_SESSION",
            "MODIFY_SESSIONS",
            "CLOSE_DAY",
            "REOPEN_DAY"
        ];

        actions.forEach(action => {
            const buttonAction = getDateActionButton(action);

            const button = root.querySelector(
                `[data-action="${buttonAction}"]`
            );

            const panel = button?.nextElementSibling;

            if (!button || !panel) return;

            const isOpen = selectedDateAction === action;

            panel.classList.toggle("is-open", isOpen);
            panel.setAttribute("aria-hidden", String(!isOpen));

            button.setAttribute("aria-expanded", String(isOpen));

            // Update the arrow.
            const arrow = button.querySelector("span:last-child");

            if (arrow) {
                arrow.textContent = isOpen ? "⌄" : "›";
            }

            // Update the View Sessions label.
            if (action === "VIEW_SESSIONS") {
                const label = button.querySelector("strong");

                if (label) {
                    label.textContent = isOpen
                        ? "Hide sessions"
                        : "View sessions";
                }
            }
        });
    }

    async function setDateAction(action) {
        if (
            action &&
            isDateClosed &&
            !["VIEW_SESSIONS", "REOPEN_DAY"].includes(action)
        ) {
            alert("This day is closed. Reopen it before making changes.");
            return;
        }

        if (action === "REOPEN_DAY" && !isDateClosed) return;

        // Tapping the currently open action collapses it.
        if (selectedDateAction === action) {
            action = null;
        }

        selectedDateAction = action;
        selectedDateSession = null;
        isSessionsExpanded = action === "VIEW_SESSIONS";

        updateAccordionVisibility();

        if (!action) return;

        const panel = getActiveDateActionPanel();
        if (!panel) {
            console.error(`Content panel not found for action: ${action}`);
            return;
        }

        if (!selectedDate) {
            panel.innerHTML = `
            <p class="schedule-error-text">
                Please select a date first.
            </p>
        `;
            return;
        }

        switch (action) {
            case "VIEW_SESSIONS":
            case "MODIFY_SESSIONS":
                if (isDateInfoLoading) {
                    renderDateSessionsLoading(panel);
                    return;
                }

                await loadDateSessions();
                break;

            case "ADD_SESSION":
                await loadAddSessionForm();
                break;

            case "CLOSE_DAY":
                renderDayConfirmation("CLOSE_DAY");
                break;

            case "REOPEN_DAY":
                renderDayConfirmation("REOPEN_DAY");
                break;
        }
    }

    function renderDateSessionsLoading(panel) {
        panel.innerHTML = `
        <div class="schedule-loading">
            <span class="schedule-spinner"></span>
            <p>Loading this month's sessions...</p>
        </div>
    `;
    }

    async function loadAddSessionForm() {
        const panel = getActiveDateActionPanel();
        if (!panel) return;

        panel.innerHTML = `
        <div class="schedule-loading">
            <span class="schedule-spinner"></span>
            <p>Loading trainer information...</p>
        </div>
    `;

        const requestedDate = selectedDate;

        try {
            await ensureTrainersLoaded();

            // Ignore stale responses if the user switched menus or dates.
            if (
                currentScreen !== "specific-date" ||
                selectedDateAction !== "ADD_SESSION" ||
                selectedDate !== requestedDate
            ) return;

            if (!trainers.length) {
                throw new Error("No active trainers are available.");
            }

            renderAddSessionForm();
        } catch (error) {
            if (
                currentScreen !== "specific-date" ||
                selectedDateAction !== "ADD_SESSION" ||
                selectedDate !== requestedDate
            ) return;

            const currentPanel = getActiveDateActionPanel();
            if (!currentPanel) return;

            currentPanel.innerHTML = `
            <div class="schedule-message schedule-error">
                <p>${escapeHtml(error.message || "Unable to load trainers.")}</p>
                <button type="button"
                        class="button button-light"
                        data-action="retry-add-trainers">
                    Try again
                </button>
            </div>
        `;
        }
    }

    function renderAddSessionForm() {
        const panel = getActiveDateActionPanel();
        if (!panel) return;

        panel.innerHTML = `
        <h3>Add extra session</h3>

        <form id="date-add-form">
            ${renderSessionEditor({
            title: "Individual Session",
            startTime: "09:30",
            endTime: "11:00",
            trainerId: trainers[0]?.trainer_id || "",
            bookingMode: "INSTANT"
        }, 0, false)}

            <div class="schedule-form-actions">
                <button type="button"
                        class="button button-outline"
                        data-action="back-specific-date">
                    Cancel
                </button>

                <button type="submit" class="button button-primary">
                    Add Session
                </button>
            </div>
        </form>
    `;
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
            session => session.status !== "CANCELLED"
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
                ${dateSessions.length
                ? dateSessions.map(renderDateSessionCard).join("")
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
    }

    function renderDateControls() {
        const controls = root.querySelector("#schedule-date-controls");
        if (!controls) return;

        const renderMenuLoading = () => `
            <div class="schedule-menu-loading">
                <span class="schedule-spinner"></span>
                <span>Loading...</span>
            </div>
        `;

        if (isDateInfoLoading) {
            controls.innerHTML = `
                <div class="schedule-date-actions">
                    <h3>Loading schedule...</h3>
                    ${renderMenuLoading()}
                    ${renderMenuLoading()}
                    ${renderMenuLoading()}
                    ${renderMenuLoading()}
                </div>
            `;
            return;
        }

        const activeAction = [
            "VIEW_SESSIONS",
            "ADD_SESSION",
            "MODIFY_SESSIONS",
            "CLOSE_DAY",
            "REOPEN_DAY"
        ].includes(selectedDateAction)
            ? selectedDateAction
            : null;

        const menuArrow = action =>
            activeAction === action ? "⌄" : "›";

        const viewLabel = activeAction === "VIEW_SESSIONS"
            ? "Hide sessions"
            : "View sessions";

        const viewButton = `
        <button class="schedule-action-row"
                data-action="date-view"
                aria-expanded="${activeAction === "VIEW_SESSIONS"}">
            <span>
                <strong>${viewLabel}</strong>
                <small>See the sessions scheduled for this date.</small>
            </span>
            <span>${menuArrow("VIEW_SESSIONS")}</span>
        </button>
    `;

        const addButton = `
        <button class="schedule-action-row"
                data-action="date-add"
                aria-expanded="${activeAction === "ADD_SESSION"}">
            <span>
                <strong>Add an extra session</strong>
                <small>Add another session for this date only.</small>
            </span>
            <span>${menuArrow("ADD_SESSION")}</span>
        </button>
    `;

        const modifyButton = `
        <button class="schedule-action-row"
                data-action="date-modify"
                aria-expanded="${activeAction === "MODIFY_SESSIONS"}">
            <span>
                <strong>Modify sessions</strong>
                <small>Change or remove sessions for this date.</small>
            </span>
            <span>${menuArrow("MODIFY_SESSIONS")}</span>
        </button>
    `;

        const closeButton = `
        <button class="schedule-action-row schedule-action-danger"
                data-action="date-close"
                aria-expanded="${activeAction === "CLOSE_DAY"}">
            <span>
                <strong>Close entire day</strong>
                <small>Make all sessions unavailable on this date.</small>
            </span>
            <span>${menuArrow("CLOSE_DAY")}</span>
        </button>
    `;

        // Every accordion gets its own permanent content container.
        const renderAccordionPanel = action => `
        <div class="schedule-accordion-panel ${activeAction === action ? "is-open" : ""
            }"
             aria-hidden="${activeAction !== action}">
            <div class="schedule-accordion-inner">
                <div class="schedule-date-action-content"
                     data-panel-for="${action}"></div>
            </div>
        </div>
    `;

        if (isDateClosed) {
            controls.innerHTML = `
            <div class="schedule-date-actions">
                <div class="schedule-date-closed-notice">
                    <strong>This day is closed.</strong>
                    <p>
                        Sessions have not been deleted. Reopen the day
                        to make eligible sessions available again.
                    </p>
                </div>

                ${viewButton}
                ${renderAccordionPanel("VIEW_SESSIONS")}

                <button class="schedule-action-row"
                        data-action="date-reopen"
                        aria-expanded="${activeAction === "REOPEN_DAY"}">
                    <span>
                        <strong>Reopen day</strong>
                        <small>
                            Restore the date without changing individual
                            session settings.
                        </small>
                    </span>
                    <span>${menuArrow("REOPEN_DAY")}</span>
                </button>

                ${renderAccordionPanel("REOPEN_DAY")}
            </div>
        `;

            return;
        }

        controls.innerHTML = `
        <div class="schedule-date-actions">
            <h3>What would you like to do?</h3>

            ${viewButton}
            ${renderAccordionPanel("VIEW_SESSIONS")}

            ${addButton}
            ${renderAccordionPanel("ADD_SESSION")}

            ${modifyButton}
            ${renderAccordionPanel("MODIFY_SESSIONS")}

            ${closeButton}
            ${renderAccordionPanel("CLOSE_DAY")}
        </div>
    `;

        updateAccordionVisibility();
    }

    function renderDateSessionCard(session) {
        const sessionId = session.id ?? session.session_id;

        const trainerName =
            session.trainer_name ||
            trainers.find(item =>
                String(item.trainer_id) === String(session.trainer_id)
            )?.name ||
            "Unknown trainer";

        const isCancelled = session.status === "CANCELLED";
        const canModify = Boolean(session.canModify) &&
            !isDateClosed &&
            !isCancelled;

        const isDeleting =
            String(selectedDeleteSessionId) === String(sessionId);

        const cost = Number(session.cost || 0);

        const bookingModeLabel =
            session.booking_mode === "APPROVAL_REQUIRED"
                ? "Requires approval"
                : "Instant booking";

        const statusLabel = session.status
            ? session.status.replaceAll("_", " ")
            : "Available";

        return `
        <article class="schedule-date-session-card">
            <div class="schedule-date-session-main">
                <div class="schedule-date-session-heading">
                    <div>
                        <h4>${escapeHtml(session.title || "Untitled session")}</h4>
                        <span class="schedule-date-session-time">
                            ${formatTime(session.start_time)}
                            – ${formatTime(session.end_time)}
                        </span>
                    </div>

                    <span class="schedule-session-status ${isCancelled ? "is-cancelled" : "is-active"
            }">
                        ${escapeHtml(statusLabel)}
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

                ${session.reason && !canModify ? `
                    <p class="schedule-date-session-note">
                        ${escapeHtml(session.reason)}
                    </p>
                ` : ""}
            </div>

            <div class="schedule-date-session-actions">
                <button type="button"
                        class="button button-outline"
                        data-action="edit-date-session"
                        data-session-id="${escapeHtml(sessionId)}"
                        ${!canModify ? "disabled" : ""}>
                    Modify
                </button>

                <button type="button"
                        class="button button-danger-outline"
                        data-action="delete-date-session"
                        data-session-id="${escapeHtml(sessionId)}"
                        ${!canModify ? "disabled" : ""}>
                    Remove
                </button>
            </div>

            ${isDeleting ? `
                <div class="schedule-date-delete-confirmation">
                    <p>Remove this session from the selected date?</p>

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
                                    data-action="cancel-delete-date-session">
                                Cancel
                            </button>

                            <button type="submit"
                                    class="button button-danger"
                                    ${isSavingDateAction ? "disabled" : ""}>
                                Confirm Remove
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

    async function submitDayAction(action, button) {
        if (!selectedDate || isDateInfoLoading) return;

        const isClosing = action === "closeScheduledDay";
        const verb = isClosing ? "close" : "reopen";

        if (!window.confirm(`Are you sure you want to ${verb} ${formatDate(selectedDate)}?`)) {
            return;
        }

        const token = getSessionToken();

        if (!token) {
            alert("Your session has expired. Please sign in again.");
            return;
        }

        const reason = isClosing
            ? (window.prompt("Reason for closing this day (optional):") || "")
            : "";

        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = isClosing ? "Closing..." : "Reopening...";

        try {
            const response = await apiRequest({
                action,
                token,
                date: selectedDate,
                ...(isClosing ? { reason } : {})
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message || `Unable to ${verb} day.`
                );
            }

            // Update the date state.
            isDateClosed = isClosing;
            knownDateClosedStates.set(selectedDate, isClosing);

            // Close the currently open accordion.
            selectedDateAction = null;
            selectedDateSession = null;
            isSessionsExpanded = false;

            // Invalidate cached schedule data.
            invalidateSelectedMonthCache();

            // Clear the previous action's content.
            const panel = root.querySelector("#schedule-date-action-panel");
            if (panel) {
                panel.replaceChildren();
            }

            // Animate the accordion closed.
            updateAccordionVisibility();

            // Rebuild the controls to reflect the new day state.
            renderDateControls();

            alert(
                isClosing
                    ? "Day closed successfully."
                    : "Day reopened successfully."
            );

        } catch (error) {
            console.error(`Unable to ${verb} day:`, error);
            alert(error.message);

            button.disabled = false;
            button.textContent = originalText;
        }
    }

    function renderDateSessionList() {
        if (isDateInfoLoading) {
            return renderDateSessionsLoading();
        }

        if (!dateSessions.length) {
            return `
                <div class="schedule-date-empty">
                    <div class="schedule-date-empty-icon">◷</div>
                    <h3>No sessions scheduled</h3>
                    <p>There are no sessions configured for this date.</p>
                </div>
            `;
        }

        return `
            <div class="schedule-date-session-grid">
                ${dateSessions.map(session => {
            const trainerName =
                session.trainer_name ||
                trainers.find(item =>
                    String(item.trainer_id) === String(session.trainer_id)
                )?.name ||
                "Unknown trainer";

            const status = String(session.status || "AVAILABLE").toUpperCase();
            const canModify = Boolean(session.canModify) && !isDateClosed;

            const cost = Number(session.cost || 0).toLocaleString("en-IN");

            return `
                        <article class="schedule-date-session-card">

                            <div class="schedule-date-session-header">
                                <div>
                                    <h3>${escapeHtml(session.title)}</h3>
                                    <span class="schedule-date-session-status ${status.toLowerCase()}">
                                        ${escapeHtml(status)}
                                    </span>
                                </div>

                                <strong class="schedule-date-session-cost">
                                    ₹${cost}
                                </strong>
                            </div>

                            <div class="schedule-date-session-details">
                                <div>
                                    <span>Time</span>
                                    <strong>
                                        ${escapeHtml(formatTime(session.start_time))}
                                        –
                                        ${escapeHtml(formatTime(session.end_time))}
                                    </strong>
                                </div>

                                <div>
                                    <span>Trainer</span>
                                    <strong>${escapeHtml(trainerName)}</strong>
                                </div>

                                <div>
                                    <span>Booking mode</span>
                                    <strong>
                                        ${escapeHtml(session.booking_mode || "INSTANT")}
                                    </strong>
                                </div>
                            </div>

                            ${session.reason && !canModify ? `
                                <p class="schedule-date-session-note">
                                    ${escapeHtml(session.reason)}
                                </p>
                            ` : ""}

                            <div class="schedule-date-session-actions">
                                <button
                                    type="button"
                                    class="secondary-button"
                                    data-action="edit-date-session"
                                    data-session-id="${escapeHtml(session.id)}"
                                    ${!canModify ? "disabled" : ""}
                                >
                                    Modify
                                </button>

                                <button
                                    type="button"
                                    class="danger-button"
                                    data-action="delete-date-session"
                                    data-session-id="${escapeHtml(session.id)}"
                                    ${!canModify ? "disabled" : ""}
                                >
                                    Remove
                                </button>
                            </div>

                        </article>
                    `;
        }).join("")}
            </div>
        `;
    }

    async function openDateSessionEditorWithTrainers(sessionId) {
        try {
            await ensureTrainersLoaded();
            if (currentScreen !== "specific-date") return;
            openDateSessionEditor(sessionId);
        } catch (error) {
            alert(error.message || "Unable to load trainer information.");
        }
    }

    function openDateSessionEditor(sessionId) {
        if (isDateClosed) {
            alert("Reopen this day before modifying sessions.");
            return;
        }

        const session = dateSessions.find(
            item => String(item.session_id) === String(sessionId)
        );

        if (!session || !session.canModify) {
            alert("This session cannot be modified.");
            return;
        }

        selectedDateSession = session;
        renderDateSessionEditor();
    }

    function renderDateSessionEditor() {
        const panel = getActiveDateActionPanel();

        if (!panel || !selectedDateSession) return;

        const session = selectedDateSession;

        const trainerOptions = trainers.map(trainer => `
            <option value="${escapeHtml(trainer.trainer_id)}"
                ${String(session.trainer_id) === String(trainer.trainer_id) ? "selected" : ""}>
                ${escapeHtml(trainer.name)}
            </option>
        `).join("");

        panel.innerHTML = `
            <div id="date-session-list">
                <button type="button"
                        class="schedule-back-button"
                        data-action="back-date-sessions">
                    ← Back to sessions
                </button>
        
                <h3>Modify session</h3>

                <form class="schedule-editor-form"
                      id="date-session-edit-form">

                    <div class="schedule-notice">
                        <strong>${formatDate(selectedDate)}</strong>
                        <p>
                            Changes apply only to this date.
                            The weekly timetable will remain unchanged.
                        </p>
                    </div>

                    <div class="schedule-field-grid">

                        <label class="schedule-field">
                            <span>Session title</span>
                            <input type="text"
                                   name="title"
                                   value="${escapeHtml(session.title)}"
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
                                   value="${escapeHtml(session.start_time)}"
                                   required>
                        </label>

                        <label class="schedule-field">
                            <span>Ending time</span>
                            <input type="time"
                                   name="endTime"
                                   value="${escapeHtml(session.end_time)}"
                                   required>
                        </label>

                        <label class="schedule-field">
                            <span>Booking type</span>
                            <select name="bookingMode">
                                <option value="INSTANT"
                                    ${session.booking_mode === "INSTANT"
                ? "selected"
                : ""}>
                                    Instant booking
                                </option>

                                <option value="APPROVAL_REQUIRED"
                                    ${session.booking_mode === "APPROVAL_REQUIRED"
                ? "selected"
                : ""}>
                                    Requires approval
                                </option>
                            </select>
                        </label>

                    </div>

                    <div class="schedule-form-actions">
                        <button type="button"
                                class="button button-outline"
                                data-action="back-date-sessions">
                            Cancel
                        </button>

                        <button type="submit"
                                class="button button-primary">
                            Save Changes
                        </button>
                    </div>

                </form>
            </div>
        `;
    }

    function renderDayConfirmation(action) {
        const panel = getActiveDateActionPanel();
        if (!panel) return;

        const isClosing = action === "CLOSE_DAY";

        panel.innerHTML = `
        <h3>
            ${isClosing ? "Close" : "Reopen"}
            ${formatDate(selectedDate)}?
        </h3>

        <p>
            ${isClosing
                ? "The day can only be closed when none of its sessions has a pending or confirmed booking. Existing session records will be preserved."
                : "Eligible sessions will become available again. Individual session changes and removals will be preserved."
            }
        </p>

        <div class="schedule-form-actions">
            <button type="button"
                    class="button button-outline"
                    data-action="back-specific-date">
                Cancel
            </button>

            <button type="button"
                    class="button ${isClosing ? "button-danger" : "button-primary"}"
                    data-action="${isClosing ? "confirm-close-day" : "confirm-reopen-day"}">
                Confirm ${isClosing ? "close" : "reopen"} day
            </button>
        </div>
    `;
    }

    function showDateAction(action) {
        if (isDateClosed && action !== "REOPEN_DAY") {
            alert("This day is closed. Reopen it before making changes.");
            return;
        }
        if (!isDateClosed && action === "REOPEN_DAY") return;

        if (selectedDateAction === action) {
            selectedDateAction = null;
            isSessionsExpanded = false;
        } else {
            selectedDateAction = action;
            isSessionsExpanded = action === "VIEW_SESSIONS";
        }

        // renderDateControls();

        const panel = getActiveDateActionPanel();
        if (!selectedDate) {
            panel.innerHTML = `<p class="schedule-error-text">Please select a date first.</p>`;
            return;
        }

        const content = {
            ADD_SESSION: `
                <h3>Add extra session</h3>
                    
                <form id="date-add-form">
                    ${renderSessionEditor({
                title: "Individual Session",
                startTime: "09:30",
                endTime: "11:00",
                trainerId: trainers[0]?.trainer_id || "",
                bookingMode: "INSTANT"
            }, 0, false)}
                    
                    <div class="schedule-form-actions">
                        <button type="button"
                                class="button button-outline"
                                data-action="back-specific-date">
                            Cancel
                        </button>
                    
                        <button type="submit"
                                class="button button-primary">
                            Add Session
                        </button>
                    </div>
                </form>
            `,

            MODIFY_SESSIONS: `
                <h3>Modify sessions</h3>
                <div id="date-session-list">
                    <div class="schedule-loading">
                        <span class="schedule-spinner"></span>
                        <p>Loading sessions...</p>
                    </div>
                </div>
            `,

            CLOSE_DAY: renderDayConfirmation("CLOSE_DAY"),

            REOPEN_DAY: renderDayConfirmation("REOPEN_DAY")
        };

        panel.innerHTML = `
            <div class="schedule-date-action-panel">
                ${content[action]}
            </div>
        `;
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
}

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
                    bookingMode: session.bookingMode || "INSTANT"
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
                <div class="schedule-heading">
                    <div>
                        <h2>Schedule</h2>
                        <p>Manage your regular timetable and date-specific changes.</p>
                    </div>
                </div>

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
                        <span class="schedule-option-icon">▦</span>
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
        <option value="${escapeHtml(trainer.id)}"
            ${session.trainerId === trainer.id ? "selected" : ""}>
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

        root.innerHTML = `
        <div class="schedule-module">
            <button class="schedule-back-button" data-action="back-overview">
                ← Back to Schedule
            </button>
            <div class="schedule-loading">
                <span class="schedule-spinner"></span>
                <p>Loading schedule...</p>
            </div>
        </div>
    `;

        try {
            if (weeklyTimetable === null) {
                const data = await loadWeeklyTimetable();
                weeklyTimetable = data.timetable;
                trainers = data.trainers;
            }

            if (currentScreen !== "specific-date") return;

            root.innerHTML = `
            <div class="schedule-module">
                <button class="schedule-back-button" data-action="back-overview">
                    ← Back to Schedule
                </button>

                <div class="schedule-heading">
                    <div>
                        <h2>Specific Date</h2>
                        <p>Make a one-time change without modifying the weekly timetable.</p>
                    </div>
                </div>

                <div class="schedule-date-card">
                    <label class="schedule-field">
                        <span>Select date</span>
                        <input type="date" id="schedule-date"
                               value="${selectedDate}" min="${todayString}">
                    </label>
                </div>

                <div id="schedule-date-controls">
                    <div class="schedule-loading">
                        <span class="schedule-spinner"></span>
                        <p>Loading date information...</p>
                    </div>
                </div>

                <div id="schedule-date-action-panel"></div>
            </div>
        `;

            loadDateSessions();
        } catch (error) {
            console.error("Specific date schedule load failed:", error);

            root.innerHTML = `
            <div class="schedule-module">
                <button class="schedule-back-button" data-action="back-overview">
                    ← Back to Schedule
                </button>
                <div class="schedule-message schedule-error">
                    <p>Unable to load schedule information.</p>
                    <button class="button button-light"
                            data-action="open-specific-date">
                        Try again
                    </button>
                </div>
            </div>
        `;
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
                showDateAction("ADD_SESSION");
                break;

            case "date-modify":
                showDateAction("MODIFY_SESSIONS");
                loadDateSessions();
                break;

            case "edit-date-session":
                openDateSessionEditor(button.dataset.sessionId);
                break;

            case "back-date-sessions":
                selectedDateSession = null;
                renderDateSessionList();
                break;

            case "date-close":
                showDateAction("CLOSE_DAY");
                break;

            case "date-reopen":
                showDateAction("REOPEN_DAY");
                break;

            case "confirm-close-day":
                submitDayAction("closeScheduledDay", button);
                break;

            case "confirm-reopen-day":
                submitDayAction("reopenScheduledDay", button);
                break;

            case "retry-date-info":
                loadDateSessions();
                break;

            case "back-specific-date":
                selectedDateAction = null;
                renderSpecificDate();
                break;
        }
    }

    function handleChange(event) {
        if (event.target.id === "schedule-date") {
            selectedDate = event.target.value;

            const panel = root.querySelector(
                "#schedule-date-action-panel"
            );

            if (panel) {
                panel.innerHTML = "";
            }

            selectedDateSession = null;
            selectedDateAction = null;
            dateSessions = [];
            isDateClosed = false;
            loadDateSessions();
        }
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

            const createdSession = response.data;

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

            alert("Session updated successfully.");
            
            // Rebuild the session list before loading updated data.
            showDateAction("MODIFY_SESSIONS");
            await loadDateSessions();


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
            bookingMode: row.querySelector('[name="bookingMode"]').value
        }));

        // Validate required fields.
        if (updatedSessions.some(session =>
            !session.title ||
            !session.startTime ||
            !session.endTime ||
            !session.trainerId
        )) {
            alert("Please complete all session fields.");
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
                    first.startTime < second.endTime &&
                    second.startTime < first.endTime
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
                    booking_mode: session.bookingMode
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


    function addWeekdaySession() {
        const list = root.querySelector("#weekday-session-list");

        const empty = list.querySelector(".schedule-empty");
        if (empty) empty.remove();

        const index = list.querySelectorAll(".schedule-session-editor").length;

        const wrapper = document.createElement("div");

        wrapper.innerHTML = renderSessionEditor({
            title: "Individual Session",
            startTime: "09:30",
            endTime: "11:00",
            trainerId: trainers[0]?.id || "",
            bookingMode: "INSTANT"
        }, index);

        list.appendChild(wrapper.firstElementChild);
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

    async function loadDateSessions() {
        if (!selectedDate || currentScreen !== "specific-date") return;

        const requestedDate = selectedDate;
        const requestId = ++dateInfoRequestId;
        isDateInfoLoading = true;
        isLoadingDateSessions = true;
        renderDateControls();

        const list = root.querySelector("#date-session-list");
        if (list) {
            list.innerHTML = `
                <div class="schedule-loading">
                    <span class="schedule-spinner"></span>
                    <p>Loading sessions...</p>
                </div>
            `;
        }

        try {
            const token = getSessionToken();
            if (!token) {
                throw new Error("Your session has expired. Please sign in again.");
            }

            if (!trainers.length) {
                const data = await loadWeeklyTimetable();
                if (requestId !== dateInfoRequestId) return;
                trainers = data.trainers;
            }

            const response = await apiRequest({
                action: "getDateSessions",
                token,
                date: requestedDate
            });

            if (!response.success) {
                throw new Error(response.error?.message || "Unable to load sessions.");
            }

            if (requestId !== dateInfoRequestId ||
                requestedDate !== selectedDate ||
                currentScreen !== "specific-date") return;

            const data = response.data || {};
            dateSessions = Array.isArray(data.sessions)
                ? data.sessions
                : (Array.isArray(response.data) ? response.data : []);
            isDateClosed = Boolean(data.isClosed);
            isDateInfoLoading = false;
            isLoadingDateSessions = false;
            renderDateControls();

            if (selectedDateAction === "MODIFY_SESSIONS") {
                renderDateSessionList();
            }
        } catch (error) {
            if (requestId !== dateInfoRequestId) return;
            console.error("Date sessions load failed:", error);
            isDateInfoLoading = false;
            isLoadingDateSessions = false;
            const controls = root.querySelector("#schedule-date-controls");
            if (controls) {
                controls.innerHTML = `
                    <div class="schedule-message schedule-error">
                        <p>${escapeHtml(error.message)}</p>
                        <button class="button button-light" data-action="retry-date-info">
                            Try again
                        </button>
                    </div>
                `;
            }
            const currentList = root.querySelector("#date-session-list");
            if (currentList) {
                currentList.innerHTML = `<p class="schedule-error-text">Unable to load sessions.</p>`;
            }
        }
    }

    function renderDateControls() {
        const controls = root.querySelector("#schedule-date-controls");
        if (!controls) return;

        if (isDateInfoLoading) {
            controls.innerHTML = `
                <div class="schedule-loading">
                    <span class="schedule-spinner"></span>
                    <p>Loading date information...</p>
                </div>
            `;
            return;
        }

        if (isDateClosed) {
            controls.innerHTML = `
                <div class="schedule-date-closed-notice">
                    <strong>This day is closed.</strong>
                    <p>Sessions have not been deleted. Reopen the day to make eligible sessions available again.</p>
                </div>
                <button class="schedule-action-row" data-action="date-reopen">
                    <span><strong>Reopen day</strong><small>Restore the date without changing individual session settings.</small></span>
                    <span>→</span>
                </button>
            `;
            return;
        }

        controls.innerHTML = `
            <div class="schedule-date-actions">
                <h3>What would you like to do?</h3>
                <button class="schedule-action-row" data-action="date-add">
                    <span><strong>Add an extra session</strong><small>Add another session for this date only.</small></span><span>→</span>
                </button>
                <button class="schedule-action-row" data-action="date-modify">
                    <span><strong>Modify sessions</strong><small>Change or remove sessions for this date.</small></span><span>→</span>
                </button>
                <button class="schedule-action-row schedule-action-danger" data-action="date-close">
                    <span><strong>Close entire day</strong><small>Make all sessions unavailable on this date.</small></span><span>→</span>
                </button>
            </div>
        `;
    }

    async function submitDayAction(action, button) {
        if (!selectedDate || isDateInfoLoading) return;

        const isClosing = action === "closeScheduledDay";
        const verb = isClosing ? "close" : "reopen";
        if (!window.confirm(`Are you sure you want to ${verb} ${formatDate(selectedDate)}?`)) return;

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
                throw new Error(response.error?.message || `Unable to ${verb} day.`);
            }

            selectedDateAction = null;
            selectedDateSession = null;
            await loadDateSessions();
            alert(isClosing ? "Day closed successfully." : "Day reopened successfully.");
        } catch (error) {
            console.error(`Unable to ${verb} day:`, error);
            alert(error.message);
            button.disabled = false;
            button.textContent = originalText;
        }
    }

    function renderDateSessionList() {
        const panel = root.querySelector("#schedule-date-action-panel");

        if (!panel) return;

        const list = panel.querySelector("#date-session-list");

        if (!list) return;

        if (isDateClosed) {
            list.innerHTML = `<div class="schedule-date-closed-notice">This day is closed. Reopen it before modifying sessions.</div>`;
            return;
        }

        if (!dateSessions.length) {
            list.innerHTML = `
            <div class="schedule-empty">
                No sessions are scheduled for this date.
            </div>
        `;
            return;
        }

        list.innerHTML = dateSessions.map(session => {
            const trainer = trainers.find(
                item => item.id === session.trainer_id
            );

            const trainerName = trainer?.name || "Unknown trainer";

            const statusText = session.canModify
                ? "Available for modification"
                : session.reason || "Cannot be modified";

            return `
            <div class="schedule-session-editor">
                <div class="schedule-session-editor-top">
                    <strong>${escapeHtml(session.title)}</strong>

                    <span>
                        ${escapeHtml(session.status)}
                    </span>
                </div>

                <div class="schedule-session-details">
                    <p>
                        ${formatTime(session.start_time)}
                        – ${formatTime(session.end_time)}
                    </p>

                    <p>
                        Trainer: ${escapeHtml(trainerName)}
                    </p>

                    <p>
                        ${escapeHtml(statusText)}
                    </p>
                </div>

                ${session.canModify ? `
                    <div class="schedule-form-actions">
                        <button type="button"
                                class="button button-light"
                                data-action="edit-date-session"
                                data-session-id="${escapeHtml(session.session_id)}">
                            Modify Session
                        </button>
                    </div>
                ` : ""}
            </div>
        `;
        }).join("");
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
        const panel = root.querySelector("#schedule-date-action-panel");

        if (!panel || !selectedDateSession) return;

        const session = selectedDateSession;

        const trainerOptions = trainers.map(trainer => `
            <option value="${escapeHtml(trainer.id)}"
                ${String(session.trainer_id) === String(trainer.id)
                ? "selected"
                : ""}>
                ${escapeHtml(trainer.name)}
            </option>
        `).join("");

        panel.innerHTML = `
            <div class="schedule-date-action-panel">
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

    function showDateAction(action) {
        if (isDateClosed && action !== "REOPEN_DAY") {
            alert("This day is closed. Reopen it before making changes.");
            return;
        }
        if (!isDateClosed && action === "REOPEN_DAY") return;

        selectedDateAction = action;

        const panel = root.querySelector("#schedule-date-action-panel");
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
                trainerId: trainers[0]?.id || "",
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

            CLOSE_DAY: `
                <h3>Close ${formatDate(selectedDate)}?</h3>
                <p>The day can only be closed when none of its sessions has a pending or confirmed booking. Existing session records will be preserved.</p>
                <div class="schedule-form-actions">
                    <button type="button" class="button button-outline" data-action="back-specific-date">Cancel</button>
                    <button type="button" class="button button-danger" data-action="confirm-close-day">Confirm close day</button>
                </div>
            `,

            REOPEN_DAY: `
                <h3>Reopen ${formatDate(selectedDate)}?</h3>
                <p>Eligible sessions will become available again. Individual session changes and removals will be preserved.</p>
                <div class="schedule-form-actions">
                    <button type="button" class="button button-outline" data-action="back-specific-date">Cancel</button>
                    <button type="button" class="button button-primary" data-action="confirm-reopen-day">Confirm reopen day</button>
                </div>
            `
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

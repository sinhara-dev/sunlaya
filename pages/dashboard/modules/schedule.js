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


    function renderSessionEditor(session, index) {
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

                <button type="button"
                        class="schedule-remove-button"
                        data-action="remove-session"
                        data-index="${index}">
                    Remove
                </button>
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


    function renderSpecificDate() {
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

                <div class="schedule-date-actions">
                    <h3>What would you like to do?</h3>

                    <button class="schedule-action-row" data-action="date-add">
                        <span>
                            <strong>Add an extra session</strong>
                            <small>Add another session for this date only.</small>
                        </span>
                        <span>→</span>
                    </button>

                    <button class="schedule-action-row" data-action="date-modify">
                        <span>
                            <strong>Modify sessions</strong>
                            <small>Change or remove sessions for this date.</small>
                        </span>
                        <span>→</span>
                    </button>

                    <button class="schedule-action-row schedule-action-danger"
                            data-action="date-close">
                        <span>
                            <strong>Close entire day</strong>
                            <small>Make all sessions unavailable on this date.</small>
                        </span>
                        <span>→</span>
                    </button>
                </div>

                <div id="schedule-date-action-panel"></div>
            </div>
        `;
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
                break;

            case "date-close":
                showDateAction("CLOSE_DAY");
                break;

            case "preview-date-action":
                alert(
                    "This is currently a frontend preview. " +
                    "No schedule changes have been saved."
                );
                break;
        }
    }

    function handleChange(event) {
        if (event.target.id === "schedule-date") {
            selectedDate = event.target.value;
        }
    }


    async function handleSubmit(event) {
        if (event.target.id !== "weekday-form") return;

        event.preventDefault();

        const form = event.target;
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

    function showDateAction(action) {
        selectedDateAction = action;

        const panel = root.querySelector("#schedule-date-action-panel");
        if (!selectedDate) {
            panel.innerHTML = `<p class="schedule-error-text">Please select a date first.</p>`;
            return;
        }

        const content = {
            ADD_SESSION: `
                <h3>Add extra session</h3>
                <label class="schedule-field">
                    <span>Starting time</span>
                    <input type="time" id="extra-session-time" value="09:30">
                </label>
                <button class="button button-primary" data-action="preview-date-action">
                    Continue
                </button>
            `,
            MODIFY_SESSIONS: `
                <h3>Modify sessions</h3>
                <p>Session-level editing for this date will be added in the next implementation step.</p>
            `,
            CLOSE_DAY: `
                <h3>Close ${formatDate(selectedDate)}?</h3>
                <p>This will make all sessions unavailable for this date. Existing bookings must be handled before closing the day.</p>
                <button class="button button-danger" data-action="preview-date-action">
                    Confirm close day
                </button>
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

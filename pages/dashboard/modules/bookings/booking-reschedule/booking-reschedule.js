
import {
    getSessionToken,
    apiRequest
} from "../../../../../shared/js/auth.js";

export function initBookingReschedule({ root, onRescheduled }) {
    if (!root) {
        throw new Error("Bookings root element was not found.");
    }

    let trainers = [];
    let sessions = [];
    let currentBooking = null;
    let isSubmitting = false;
    let requestVersion = 0;

    const modal = document.createElement("div");
    modal.className = "booking-reschedule-overlay";
    modal.hidden = true;

    modal.innerHTML = `
        <section class="booking-reschedule-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="br-title">

            <header class="booking-reschedule-header">
                <div>
                    <span class="section-eyebrow">CUSTOMER MANAGEMENT</span>
                    <h2 id="br-title">Reschedule booking</h2>
                    <p>Choose a new session for this customer.</p>
                </div>

                <button type="button" class="booking-reschedule-close"
                    data-close aria-label="Close">×</button>
            </header>

            <form id="br-form">
                <div class="booking-reschedule-customer">
                    <strong id="br-customer-name"></strong>
                    <span id="br-customer-mobile"></span>
                    <small id="br-current-session"></small>
                </div>

                <div class="booking-reschedule-fields">
                    <div class="booking-reschedule-field">
                        <label for="br-date">New session date</label>
                        <input type="date" id="br-date" required>
                    </div>

                    <div class="booking-reschedule-field">
                        <label for="br-trainer">Trainer</label>
                        <select id="br-trainer" required>
                            <option value="">Loading trainers...</option>
                        </select>
                    </div>

                    <div class="booking-reschedule-field booking-reschedule-session-field">
                        <label>Available sessions</label>
                        <div id="br-sessions" aria-live="polite">
                            <p class="booking-reschedule-hint">
                                Select a date and trainer.
                            </p>
                        </div>
                    </div>
                </div>

                <p class="booking-reschedule-error" id="br-error"
                    role="alert" hidden></p>

                <footer class="booking-reschedule-footer">
                    <button type="button" class="booking-reschedule-secondary"
                        data-close>Cancel</button>

                    <button type="submit" class="booking-reschedule-submit"
                        id="br-submit" disabled>
                        Confirm reschedule
                    </button>
                </footer>
            </form>
        </section>
    `;

    root.appendChild(modal);

    const form = modal.querySelector("#br-form");
    const dateInput = modal.querySelector("#br-date");
    const trainerSelect = modal.querySelector("#br-trainer");
    const sessionsContainer = modal.querySelector("#br-sessions");
    const errorElement = modal.querySelector("#br-error");
    const submitButton = modal.querySelector("#br-submit");

    function localDateString() {
        const now = new Date();

        return [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");
    }

    function showError(message) {
        errorElement.textContent = message;
        errorElement.hidden = false;
    }

    function clearError() {
        errorElement.textContent = "";
        errorElement.hidden = true;
    }

    function setSessionsMessage(message) {
        sessionsContainer.innerHTML = "";

        const paragraph = document.createElement("p");
        paragraph.className = "booking-reschedule-hint";
        paragraph.textContent = message;

        sessionsContainer.appendChild(paragraph);
    }

    function selectedSessionId() {
        return form.querySelector(
            'input[name="newSessionId"]:checked'
        )?.value || "";
    }

    function updateSubmitState() {
        submitButton.disabled =
            isSubmitting ||
            !selectedSessionId() ||
            !form.checkValidity();
    }

    async function request(action, payload = {}) {
        const token = getSessionToken();

        if (!token) {
            throw new Error(
                "Your session has expired. Please sign in again."
            );
        }

        const response = await apiRequest({
            action,
            token,
            ...payload
        });

        if (!response || !response.success) {
            throw new Error(
                response?.error?.message ||
                response?.error ||
                "The request could not be completed."
            );
        }

        return response.data;
    }

    async function loadTrainers() {
        trainerSelect.disabled = true;
        trainerSelect.innerHTML =
            '<option value="">Loading trainers...</option>';

        const result = await request("getActiveTrainers");

        trainers = Array.isArray(result) ? result : [];

        trainerSelect.innerHTML =
            '<option value="">Select a trainer</option>';

        trainers.forEach(trainer => {
            const option = document.createElement("option");
            option.value = trainer.trainer_id;
            option.textContent = trainer.name;
            trainerSelect.appendChild(option);
        });

        trainerSelect.disabled = trainers.length === 0;

        if (!trainers.length) {
            setSessionsMessage("No active trainers are available.");
        }
    }

    async function loadSessions() {
        const version = ++requestVersion;

        clearError();
        sessions = [];
        submitButton.disabled = true;

        const date = dateInput.value;
        const trainerId = trainerSelect.value;

        if (!date || !trainerId) {
            setSessionsMessage("Select a date and trainer.");
            return;
        }

        setSessionsMessage("Loading available sessions...");

        try {
            const result = await request(
                "getStaffAvailableSessions",
                { date }
            );

            if (
                modal.hidden ||
                version !== requestVersion
            ) {
                return;
            }

            sessions = (Array.isArray(result) ? result : [])
                .filter(session =>
                    session.isAvailable &&
                    String(session.trainerId) === String(trainerId) &&
                    String(session.sessionId) !==
                        String(currentBooking?.session_id)
                );

            renderSessions();

        } catch (error) {
            if (version !== requestVersion || modal.hidden) return;

            setSessionsMessage("Unable to load available sessions.");
            showError(error.message);
        }
    }

    function renderSessions() {
        sessionsContainer.innerHTML = "";

        if (!sessions.length) {
            setSessionsMessage(
                "No available sessions for this trainer on the selected date."
            );
            return;
        }

        sessions.forEach(session => {
            const label = document.createElement("label");
            label.className = "booking-reschedule-session-option";

            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = "newSessionId";
            radio.value = session.sessionId;

            const details = document.createElement("span");
            details.className = "booking-reschedule-session-details";

            const title = document.createElement("strong");
            title.textContent = session.title;

            const time = document.createElement("small");
            time.textContent =
                `${session.startTime} – ${session.endTime}`;

            details.append(title, time);
            label.append(radio, details);

            radio.addEventListener("change", updateSubmitState);

            sessionsContainer.appendChild(label);
        });

        updateSubmitState();
    }

    async function open(booking) {
        if (!booking) return;

        if (!booking.session_date || !booking.session_id) {
            window.alert(
                "The current session information is unavailable. " +
                "This booking cannot be rescheduled."
            );
            return;
        }

        if (!["PENDING", "CONFIRMED"].includes(
            String(booking.status).toUpperCase()
        )) {
            window.alert("Only active bookings can be rescheduled.");
            return;
        }

        currentBooking = booking;
        requestVersion++;

        modal.hidden = false;
        clearError();

        form.reset();
        sessions = [];

        const today = localDateString();

        dateInput.min = today;
        dateInput.value =
            booking.session_date >= today
                ? booking.session_date
                : today;

        modal.querySelector("#br-customer-name").textContent =
            booking.customer_name || "Customer";

        modal.querySelector("#br-customer-mobile").textContent =
            booking.mobile || "";

        modal.querySelector("#br-current-session").textContent =
            `Current: ${booking.session_title || "Session"} · ` +
            `${booking.session_date} · ` +
            `${booking.start_time || ""} – ${booking.end_time || ""} · ` +
            `${booking.trainer_name || "Trainer unavailable"}`;

        submitButton.disabled = true;

        try {
            await loadTrainers();

            if (modal.hidden) return;

            if (booking.trainer_id) {
                const matchingTrainer = trainers.find(
                    trainer =>
                        String(trainer.trainer_id) ===
                        String(booking.trainer_id)
                );

                if (matchingTrainer) {
                    trainerSelect.value = matchingTrainer.trainer_id;
                }
            }

            await loadSessions();

        } catch (error) {
            if (!modal.hidden) showError(error.message);
        }
    }

    function close() {
        if (isSubmitting) return;

        requestVersion++;
        modal.hidden = true;
        currentBooking = null;
        sessions = [];
        form.reset();
        clearError();
        submitButton.disabled = true;
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (isSubmitting || !currentBooking) return;

        const newSessionId = selectedSessionId();

        if (!newSessionId) {
            showError("Please select a new session.");
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to reschedule this booking?"
        );

        if (!confirmed) return;

        clearError();

        isSubmitting = true;
        submitButton.disabled = true;
        submitButton.textContent = "Rescheduling...";

        try {
            await request("rescheduleBooking", {
                bookingId: currentBooking.booking_id,
                newSessionId
            });

            modal.hidden = true;
            currentBooking = null;
            sessions = [];
            form.reset();

            if (typeof onRescheduled === "function") {
                await onRescheduled();
            }

        } catch (error) {
            showError(error.message);
        } finally {
            isSubmitting = false;
            submitButton.textContent = "Confirm reschedule";

            if (!modal.hidden) {
                updateSubmitState();
            }
        }
    }

    dateInput.addEventListener("change", loadSessions);
    trainerSelect.addEventListener("change", loadSessions);

    form.addEventListener("input", updateSubmitState);
    form.addEventListener("change", updateSubmitState);
    form.addEventListener("submit", handleSubmit);

    modal.querySelectorAll("[data-close]").forEach(button => {
        button.addEventListener("click", close);
    });

    modal.addEventListener("click", event => {
        if (event.target === modal) close();
    });

    return {
        open,
        close,
        destroy() {
            requestVersion++;
            modal.remove();
        }
    };
}

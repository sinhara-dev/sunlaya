
import {
    getSessionToken,
    apiRequest
} from "../../../../../shared/js/auth.js";

export function initBookingCreate({ root, onCreated }) {
    if (!root) {
        throw new Error("Bookings root element was not found.");
    }

    let trainers = [];
    let sessions = [];
    let isSubmitting = false;

    const modal = document.createElement("div");
    modal.className = "booking-create-overlay";
    modal.hidden = true;

    modal.innerHTML = `
        <section
            class="booking-create-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-create-title"
        >
            <header class="booking-create-header">
                <div>
                    <span class="section-eyebrow">CUSTOMER MANAGEMENT</span>
                    <h2 id="booking-create-title">New booking</h2>
                    <p>Create a confirmed customer appointment.</p>
                </div>

                <button
                    type="button"
                    class="booking-create-close"
                    data-close
                    aria-label="Close"
                >×</button>
            </header>

            <form id="booking-create-form">
                <div class="booking-create-fields">

                    <div class="booking-create-field">
                        <label for="bc-name">Customer name</label>

                        <input
                            id="bc-name"
                            name="customerName"
                            type="text"
                            maxlength="100"
                            placeholder="Enter customer name"
                            autocomplete="off"
                            required
                        >

                        <div
                            id="bc-customer-suggestions"
                            class="booking-create-suggestions"
                            hidden
                        ></div>
                    </div>

                    <div class="booking-create-field">
                        <label for="bc-mobile">Mobile number</label>

                        <div class="booking-create-input-with-action">
                            <input
                                id="bc-mobile"
                                name="mobile"
                                type="tel"
                                maxlength="20"
                                placeholder="Enter mobile number"
                                autocomplete="tel"
                                required
                            >

                            <button
                                type="button"
                                id="bc-contact-picker"
                                class="booking-create-contact-button"
                                aria-label="Select from contacts"
                                title="Select from contacts"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="20"
                                    height="20"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.8"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                                    <circle cx="10" cy="7" r="4"/>
                                    <path d="M20 8v6"/>
                                    <path d="M17 11h6"/>
                                </svg>
                            </button>
                        </div>
                    </div>

                    <div class="booking-create-field">
                        <label for="bc-place">Place <span>(optional)</span></label>
                        <input
                            id="bc-place"
                            name="place"
                            type="text"
                            maxlength="150"
                            placeholder="Customer's place"
                        >
                    </div>

                    <div class="booking-create-field">
                        <label for="bc-date">Session date</label>
                        <input
                            id="bc-date"
                            name="date"
                            type="date"
                            required
                        >
                    </div>

                    <div class="booking-create-field">
                        <label for="bc-trainer">Trainer</label>
                        <select id="bc-trainer" name="trainerId" required>
                            <option value="">Loading trainers...</option>
                        </select>
                    </div>

                    <div class="booking-create-field booking-create-session-field">
                        <label>Available sessions</label>
                        <div
                            id="bc-sessions"
                            class="booking-create-sessions"
                            aria-live="polite"
                        >
                            <p class="booking-create-hint">
                                Select a date and trainer to see available sessions.
                            </p>
                        </div>
                    </div>

                </div>

                <p
                    class="booking-create-error"
                    id="bc-error"
                    role="alert"
                    hidden
                ></p>

                <footer class="booking-create-footer">
                    <button
                        type="button"
                        class="booking-create-secondary"
                        data-close
                    >Cancel</button>

                    <button
                        type="submit"
                        class="booking-create-submit"
                        id="bc-submit"
                        disabled
                    >Create booking</button>
                </footer>
            </form>
        </section>
    `;

    root.appendChild(modal);

    const form = modal.querySelector("#booking-create-form");
    const dateInput = modal.querySelector("#bc-date");
    const trainerSelect = modal.querySelector("#bc-trainer");
    const sessionsContainer = modal.querySelector("#bc-sessions");
    const errorElement = modal.querySelector("#bc-error");
    const submitButton = modal.querySelector("#bc-submit");

    const customerNameInput = modal.querySelector("#bc-name");
    const mobileInput = modal.querySelector("#bc-mobile");

    const customerSuggestions = modal.querySelector(
        "#bc-customer-suggestions"
    );

    const contactPickerButton = modal.querySelector(
        "#bc-contact-picker"
    );

    let customerHistory = [];

    function localDateString() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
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
        paragraph.className = "booking-create-hint";
        paragraph.textContent = message;

        sessionsContainer.appendChild(paragraph);
    }

    function getSelectedSession() {
        const selected = form.querySelector(
            'input[name="sessionId"]:checked'
        );

        return selected ? selected.value : "";
    }

    function updateSubmitState() {
        submitButton.disabled =
            isSubmitting ||
            !getSelectedSession() ||
            !form.checkValidity();
    }

    function close() {
        hideCustomerSuggestions();
        if (isSubmitting) return;

        modal.hidden = true;
        form.reset();
        sessions = [];
        clearError();

        submitButton.disabled = true;
        setSessionsMessage(
            "Select a date and trainer to see available sessions."
        );
    }

    function loadCustomerHistory() {
        try {
            const stored = JSON.parse(
                localStorage.getItem("sunlaya_customer_history") || "[]"
            );

            customerHistory = Array.isArray(stored)
                ? stored.filter(customer =>
                    customer &&
                    customer.name &&
                    customer.mobile
                )
                : [];

        } catch (error) {
            console.warn("Unable to read customer history:", error);
            customerHistory = [];
        }
    }

    function hideCustomerSuggestions() {
        customerSuggestions.innerHTML = "";
        customerSuggestions.hidden = true;
    }

    function selectCustomer(customer) {
        customerNameInput.value = customer.name;
        mobileInput.value = customer.mobile;
        form.querySelector("#bc-place").value = customer.place || "";

        hideCustomerSuggestions();
        updateSubmitState();
    }

    function renderCustomerSuggestions() {
        const query = customerNameInput.value.trim().toLowerCase();

        customerSuggestions.innerHTML = "";

        if (!query) {
            hideCustomerSuggestions();
            return;
        }

        const matches = customerHistory
            .filter(customer =>
                customer.name.toLowerCase().includes(query)
            )
            .slice(0, 6);

        if (!matches.length) {
            hideCustomerSuggestions();
            return;
        }

        matches.forEach(customer => {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "booking-create-suggestion";

            const details = document.createElement("span");
            details.className = "booking-create-suggestion-details";

            const name = document.createElement("strong");
            name.textContent = customer.name;

            const secondary = document.createElement("small");
            secondary.textContent = [
                customer.mobile,
                customer.place
            ].filter(Boolean).join(" · ");

            details.append(name, secondary);
            button.appendChild(details);

            button.addEventListener("click", () => {
                selectCustomer(customer);
            });

            customerSuggestions.appendChild(button);
        });

        customerSuggestions.hidden = false;
    }

    function initializeContactPicker() {
        const isSupported =
            window.isSecureContext &&
            "contacts" in navigator &&
            typeof navigator.contacts?.select === "function";

        contactPickerButton.hidden = !isSupported;

        if (!isSupported) return;

        contactPickerButton.addEventListener("click", async () => {
            try {
                const contacts = await navigator.contacts.select(
                    ["name", "tel"],
                    { multiple: false }
                );

                if (!contacts.length) return;

                const contact = contacts[0];
                const phone = contact.tel?.[0] || "";

                if (!phone) {
                    showError("The selected contact has no phone number.");
                    return;
                }

                mobileInput.value = phone;

                if (!customerNameInput.value.trim() && contact.name?.[0]) {
                    customerNameInput.value = contact.name[0];
                }

                hideCustomerSuggestions();
                clearError();
                updateSubmitState();

            } catch (error) {
                // Closing the contact picker is not an application error.
                if (error.name !== "AbortError") {
                    console.error("Unable to select contact:", error);
                    showError("Unable to access the selected contact.");
                }
            }
        });
    }

    async function open(preselectedSession = null) {
        modal.hidden = false;
        clearError();

        loadCustomerHistory();

        dateInput.min = localDateString();

        form.querySelector("#bc-name").focus();

        // Fast path: session selected from the availability list.
        if (preselectedSession) {
            const trainerId =
                preselectedSession.trainerId ??
                preselectedSession.trainer_id ??
                "";

            const trainerName =
                preselectedSession.trainerName ??
                preselectedSession.trainer_name ??
                "Trainer";

            const sessionId =
                preselectedSession.sessionId ??
                preselectedSession.session_id ??
                "";

            const date = preselectedSession.date || localDateString();

            if (!trainerId || !sessionId) {
                showError("Invalid session information. Please select another session.");
                return;
            }

            dateInput.value = date;

            // Populate only the already-selected trainer.
            trainers = [{
                trainer_id: trainerId,
                name: trainerName
            }];

            trainerSelect.innerHTML = "";

            const option = document.createElement("option");
            option.value = trainerId;
            option.textContent = trainerName;
            option.selected = true;

            trainerSelect.appendChild(option);
            trainerSelect.disabled = false;

            // Reuse the selected session without an API request.
            sessions = [{
                sessionId,
                date,
                trainerId,
                title: preselectedSession.title || "Session",
                startTime:
                    preselectedSession.startTime ??
                    preselectedSession.start_time ??
                    "",
                endTime:
                    preselectedSession.endTime ??
                    preselectedSession.end_time ??
                    "",
                isAvailable: true
            }];

            renderSessions();

            const radio = sessionsContainer.querySelector(
                'input[name="sessionId"]'
            );

            if (radio) {
                radio.checked = true;
            }

            updateSubmitState();
            return;
        }

        // Normal path: New booking button.
        dateInput.value = localDateString();

        sessions = [];
        submitButton.disabled = true;

        await loadTrainers();

        if (modal.hidden) return;

        await loadSessions();
    }

    async function request(action, payload = {}) {
        const token = getSessionToken();

        if (!token) {
            throw new Error("Your session has expired. Please sign in again.");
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
        trainerSelect.innerHTML = `
            <option value="">Loading trainers...</option>
        `;

        trainerSelect.disabled = true;

        try {
            const result = await request("getActiveTrainers");

            trainers = Array.isArray(result) ? result : [];

            trainerSelect.innerHTML = `
                <option value="">Select a trainer</option>
            `;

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

        } catch (error) {
            trainerSelect.innerHTML = `
                <option value="">Unable to load trainers</option>
            `;

            showError(error.message);
        }
    }

    async function loadSessions() {
        clearError();

        const date = dateInput.value;
        const trainerId = trainerSelect.value;

        sessions = [];
        submitButton.disabled = true;

        if (!date || !trainerId) {
            setSessionsMessage("Select a date and trainer to see available sessions.");
            return;
        }

        setSessionsMessage("Loading available sessions...");

        try {
            const result = await request("getStaffAvailableSessions", {
                date
            });

            if (modal.hidden) return;

            sessions = (Array.isArray(result) ? result : []).filter(session =>
                session.isAvailable &&
                String(session.trainerId) === String(trainerId)
            );

            renderSessions();

        } catch (error) {
            setSessionsMessage("Unable to load sessions.");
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
            label.className = "booking-create-session-option";

            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = "sessionId";
            radio.value = session.sessionId;

            const details = document.createElement("span");
            details.className = "booking-create-session-details";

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

    async function handleSubmit(event) {
        event.preventDefault();

        if (isSubmitting) return;

        clearError();

        const sessionId = getSelectedSession();

        if (!sessionId) {
            showError("Please select a session.");
            return;
        }

        const formData = new FormData(form);

        const payload = {
            sessionId,
            date: formData.get("date"),
            trainerId: formData.get("trainerId"),
            customerName: String(formData.get("customerName")).trim(),
            mobile: String(formData.get("mobile")).trim(),
            place: String(formData.get("place") || "").trim()
        };

        isSubmitting = true;
        submitButton.disabled = true;
        submitButton.textContent = "Creating...";

        try {
            await request("createStaffBooking", payload);

            modal.hidden = true;
            form.reset();

            sessions = [];
            setSessionsMessage(
                "Select a date and trainer to see available sessions."
            );

            if (typeof onCreated === "function") {
                await onCreated();
            }

        } catch (error) {
            showError(error.message);

            // The selected session may have been booked by someone else.
            await loadSessions();

        } finally {
            isSubmitting = false;
            submitButton.textContent = "Create booking";
            updateSubmitState();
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

    customerNameInput.addEventListener(
        "input",
        renderCustomerSuggestions
    );

    customerNameInput.addEventListener("focus", () => {
        renderCustomerSuggestions();
    });

    document.addEventListener("click", event => {
        if (!customerSuggestions.contains(event.target) &&
            event.target !== customerNameInput) {
            hideCustomerSuggestions();
        }
    });

    initializeContactPicker();

    function handleBookingCreateEvent() {
        open();
    }

    root.addEventListener("bookingcreate", handleBookingCreateEvent);

    return {
        open,
        close,
        destroy() {
            root.removeEventListener(
                "bookingcreate",
                handleBookingCreateEvent
            );

            modal.remove();
        }
    };
}

import {
    getAvailableTrainers
} from "../../../../../../../../../domain/trainer/trainer-service.js";

import {
    editSession
} from "../../../../../../../../../domain/timetable/timetable-service.js";


function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function convertTo24HourTime(value) {
    const match = String(value)
        .trim()
        .match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i);

    if (!match) {
        return null;
    }

    let hours = Number(match[1]);
    const minutes = match[2];
    const period = match[3].toUpperCase();

    if (period === "AM" && hours === 12) {
        hours = 0;
    } else if (period === "PM" && hours !== 12) {
        hours += 12;
    }

    return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function formatTime12Hour(value) {
    const [hours, minutes] = value.split(":");
    const date = new Date();

    date.setHours(Number(hours), Number(minutes), 0, 0);

    return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
}

function renderTrainerSkeleton() {
    return `
        <div class="add-session-trainer-skeleton">
            <div class="skeleton-line"></div>
        </div>
    `;
}

function renderTrainerOptions(trainers, selectedTrainerId) {
    const selectedTrainerExists = trainers.some(
        trainer => trainer.id === selectedTrainerId
    );

    return `
        <option value="">Select a trainer</option>

        ${selectedTrainerId && !selectedTrainerExists
            ? `
                    <option value="${escapeHTML(selectedTrainerId)}" disabled>
                        Current trainer unavailable — select another
                    </option>
                `
            : ""
        }

        ${trainers.map(trainer => `
            <option
                value="${escapeHTML(trainer.id)}"
                ${trainer.id === selectedTrainerId ? "selected" : ""}
            >
                ${escapeHTML(trainer.name)}
            </option>
        `).join("")}
    `;
}

export function renderEditSessionModal() {
    return `
        <div
            class="add-session-modal edit-session-modal"
            data-edit-session-modal
            hidden
        >
            <div
                class="add-session-backdrop"
                data-edit-session-backdrop
            ></div>

            <section
                class="add-session-dialog edit-session-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-session-title"
            >
                <div class="add-session-header">
                    <div>
                        <h2 id="edit-session-title">Edit Session</h2>
                        <p data-edit-session-weekday></p>
                    </div>

                    <button
                        type="button"
                        class="add-session-close"
                        data-edit-session-close
                        aria-label="Close"
                    >
                        &times;
                    </button>
                </div>

                <form data-edit-session-form>
                    <div class="add-session-form-content">
                        <div class="add-session-field">
                            <label for="edit-session-trainer">
                                Trainer
                            </label>

                            <div data-edit-session-trainer-container>
                                ${renderTrainerSkeleton()}
                            </div>
                        </div>

                        <div class="add-session-field">
                            <label for="edit-session-name">
                                Session name
                            </label>

                            <input
                                id="edit-session-name"
                                name="name"
                                type="text"
                                maxlength="100"
                                placeholder="Enter session name"
                                required
                            >
                        </div>

                        <div class="add-session-time-fields">
                            <div class="add-session-field">
                                <label for="edit-session-start-time">
                                    Start time (AM/PM)
                                </label>

                                <input
                                    id="edit-session-start-time"
                                    name="startTime"
                                    type="time"
                                    inputmode="text"
                                    placeholder="09:30 AM"
                                    maxlength="8"
                                    pattern="(0?[1-9]|1[0-2]):[0-5][0-9] ?([AaPp][Mm])"
                                    autocomplete="off"
                                    required
                                >
                            </div>

                            <div class="add-session-field">
                                <label for="edit-session-end-time">
                                    End time (AM/PM)
                                </label>

                                <input
                                    id="edit-session-end-time"
                                    name="endTime"
                                    type="time"
                                    inputmode="text"
                                    placeholder="11:00 AM"
                                    maxlength="8"
                                    pattern="(0?[1-9]|1[0-2]):[0-5][0-9] ?([AaPp][Mm])"
                                    autocomplete="off"
                                    required
                                >
                            </div>
                        </div>

                        <div class="add-session-field">
                            <label for="edit-session-price">
                                Price
                            </label>

                            <input
                                id="edit-session-price"
                                name="price"
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="Enter session price"
                                required
                            >
                        </div>

                        <p
                            class="add-session-error"
                            data-edit-session-error
                            role="alert"
                            hidden
                        ></p>
                    </div>

                    <div class="add-session-actions">
                        <button
                            type="button"
                            class="add-session-cancel"
                            data-edit-session-close
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            class="add-session-save"
                            data-edit-session-save
                            disabled
                        >
                            Update Session
                        </button>
                    </div>
                </form>
            </section>
        </div>
    `;
}

export function initializeEditSession(container, {
    weekday,
    weekdayName,
    onUpdated
}) {
    const modal = container.querySelector(
        "[data-edit-session-modal]"
    );

    if (!modal) {
        return;
    }

    const form = modal.querySelector("[data-edit-session-form]");

    const trainerContainer = modal.querySelector(
        "[data-edit-session-trainer-container]"
    );

    const weekdayLabel = modal.querySelector(
        "[data-edit-session-weekday]"
    );

    const errorElement = modal.querySelector(
        "[data-edit-session-error]"
    );

    const updateButton = modal.querySelector(
        "[data-edit-session-save]"
    );

    let currentSession = null;
    let trainers = null;
    let trainersLoaded = false;
    let loadingTrainers = false;
    let saving = false;
    let hasActiveTrainers = false;
    let openRequestId = 0;

    weekdayLabel.textContent = weekdayName;

    function setError(message = "") {
        errorElement.textContent = message;
        errorElement.hidden = !message;
    }

    function setSavingState(isSaving) {
        saving = isSaving;

        form.querySelectorAll("input, select, button").forEach(element => {
            if (element.matches("[data-edit-session-close]")) {
                element.disabled = isSaving;
                return;
            }

            if (element === updateButton) {
                element.disabled = isSaving || !trainersLoaded || !hasActiveTrainers;
                return;
            }

            element.disabled = isSaving;
        });

        updateButton.classList.toggle("is-saving", isSaving);
        updateButton.setAttribute("aria-busy", String(isSaving));
    }

    function renderTrainerSelect(session) {
        trainerContainer.innerHTML = `
            <select
                id="edit-session-trainer"
                name="trainerId"
                required
            >
                ${renderTrainerOptions(trainers, session.trainerId)}
            </select>
        `;

        updateButton.disabled = !hasActiveTrainers;
    }

 async function loadTrainers(session) {
    if (trainersLoaded) {
        renderTrainerSelect(session);
        return;
    }

    if (loadingTrainers) {
        return;
    }

    loadingTrainers = true;
    trainerContainer.innerHTML = renderTrainerSkeleton();
    updateButton.disabled = true;

    try {
        const result = await getAvailableTrainers();

        trainers = result;
        trainersLoaded = true;
        hasActiveTrainers = trainers.length > 0;

        if (!modal.isConnected || modal.hidden || !currentSession) {
            return;
        }

        renderTrainerSelect(currentSession);
    } catch (error) {
        console.error("Unable to load active trainers:", error);

        if (!modal.isConnected || modal.hidden || !currentSession) {
            return;
        }

        trainerContainer.innerHTML = `
            <div class="add-session-trainer-error">
                <span>Unable to load trainers.</span>
                <button
                    type="button"
                    data-edit-session-retry-trainers
                >
                    Try again
                </button>
            </div>
        `;
    } finally {
        loadingTrainers = false;
    }
}

    function openModal(session) {
        if (saving || !session) {
            return;
        }

        currentSession = session;
        openRequestId += 1;

        const requestId = openRequestId;

        form.reset();
        setError("");

        form.elements.name.value = session.name ?? "";
        form.elements.startTime.value = session.startTime;
        form.elements.endTime.value = session.endTime;
        form.elements.price.value = session.price ?? "";

        modal.hidden = false;
        document.body.classList.add("modal-open");

        if (trainersLoaded) {
            renderTrainerSelect(session);
        } else {
            trainerContainer.innerHTML = renderTrainerSkeleton();
            updateButton.disabled = true;
            loadTrainers(session);
        }

        form.elements.name.focus();
    }

    function closeModal(force = false) {
        if (saving && !force) {
            return;
        }

        openRequestId += 1;
        modal.hidden = true;
        document.body.classList.remove("modal-open");

        setError("");
        form.reset();

        currentSession = null;
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (
            saving ||
            !currentSession ||
            !trainersLoaded ||
            !hasActiveTrainers
        ) {
            return;
        }

        setError("");

        if (!form.reportValidity()) {
            return;
        }

        const formData = new FormData(form);

        const startTime = formData.get("startTime");

        const endTime = formData.get("endTime");

        if (!startTime || !endTime) {
            setError("Enter valid times using the AM/PM format.");
            return;
        }

        if (endTime <= startTime) {
            setError("End time must be later than start time.");
            return;
        }

        const session = {
            trainerId: formData.get("trainerId"),
            name: String(formData.get("name") ?? "").trim(),
            startTime,
            endTime,
            price: Number(formData.get("price"))
        };

        try {
            setSavingState(true);

            await editSession(
                weekday,
                currentSession.id,
                session
            );

            closeModal(true);

            await onUpdated?.();
            
        } catch (error) {
            console.error("Unable to update session:", error);

            setError(
                error.message || "Unable to update the session. Please try again."
            );
        } finally {
            setSavingState(false);
        }
    }

    function handleModalClick(event) {
        if (
            event.target.matches("[data-edit-session-backdrop]") ||
            event.target.closest("[data-edit-session-close]")
        ) {
            closeModal();
            return;
        }

        if (event.target.closest("[data-edit-session-retry-trainers]")) {
            if (currentSession) {
                loadTrainers(currentSession);
            }
        }
    }

    function handleKeydown(event) {
        if (event.key === "Escape" && !modal.hidden) {
            closeModal();
        }
    }

    form.addEventListener("submit", handleSubmit);
    modal.addEventListener("click", handleModalClick);
    document.addEventListener("keydown", handleKeydown);

    return {
        open: openModal,

        cleanup() {
            openRequestId += 1;

            form.removeEventListener("submit", handleSubmit);
            modal.removeEventListener("click", handleModalClick);
            document.removeEventListener("keydown", handleKeydown);

            document.body.classList.remove("modal-open");
        }
    };
}
import {
    getAvailableTrainers
} from "../../../../../../../domain/trainer/trainer-service.js"

import {
    addSession
} from "../../../../../../../domain/timetable/timetable-service.js"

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

function renderTrainerSkeleton() {
    return `
        <div class="add-session-trainer-skeleton">
            <div class="skeleton-line"></div>
        </div>
    `;
}

function renderTrainerOptions(trainers) {
    if (!trainers.length) {
        return `
            <option value="">No active trainers available</option>
        `;
    }

    return `
        <option value="">Select a trainer</option>
        ${trainers.map(trainer => `
            <option value="${escapeHTML(trainer.id)}">
                ${escapeHTML(trainer.name)}
            </option>
        `).join("")}
    `;
}

export function renderAddSessionModal() {
    return `
        <div class="add-session-modal" data-add-session-modal hidden>
            <div
                class="add-session-backdrop"
                data-add-session-backdrop
            ></div>

            <section
                class="add-session-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="add-session-title"
            >
                <div class="add-session-header">
                    <div>
                        <h2 id="add-session-title">Add Session</h2>
                        <p data-add-session-weekday></p>
                    </div>

                    <button
                        type="button"
                        class="add-session-close"
                        data-add-session-close
                        aria-label="Close"
                    >
                        &times;
                    </button>
                </div>

                <form data-add-session-form>
                    <div class="add-session-form-content">
                        <div class="add-session-field">
                            <label for="add-session-trainer">
                                Trainer
                            </label>

                            <div data-add-session-trainer-container>
                                ${renderTrainerSkeleton()}
                            </div>
                        </div>

                        <div class="add-session-field">
                            <label for="add-session-name">
                                Session name
                            </label>

                            <input
                                id="add-session-name"
                                name="name"
                                type="text"
                                maxlength="100"
                                placeholder="Enter session name"
                                required
                            >
                        </div>

                        <div class="add-session-time-fields">
                            <div class="add-session-field">
                                <label for="add-session-start-time">
                                    Start time (AM/PM)
                                </label>

                                <input
                                    id="add-session-start-time"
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
                                <label for="add-session-end-time">
                                    End time (AM/PM)
                                </label>

                                <input
                                    id="add-session-end-time"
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
                            <label for="add-session-price">
                                Price
                            </label>

                            <input
                                id="add-session-price"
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
                            data-add-session-error
                            role="alert"
                            hidden
                        ></p>
                    </div>

                    <div class="add-session-actions">
                        <button
                            type="button"
                            class="add-session-cancel"
                            data-add-session-close
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            class="add-session-save"
                            data-add-session-save
                            disabled
                        >
                            Save Session
                        </button>
                    </div>
                </form>
            </section>
        </div>
    `;
}

export function initializeAddSession(container, {
    weekday,
    weekdayName,
    onSaved
}) {
    const modal = container.querySelector(
        "[data-add-session-modal]"
    );

    if (!modal) {
        return;
    }

    const form = modal.querySelector("[data-add-session-form]");
    const trainerContainer = modal.querySelector(
        "[data-add-session-trainer-container]"
    );
    const weekdayLabel = modal.querySelector(
        "[data-add-session-weekday]"
    );
    const errorElement = modal.querySelector(
        "[data-add-session-error]"
    );
    const saveButton = modal.querySelector(
        "[data-add-session-save]"
    );

    let trainersLoaded = false;
    let loadingTrainers = false;
    let saving = false;
    let hasActiveTrainers = false;

    weekdayLabel.textContent = weekdayName;

    function setError(message = "") {
        errorElement.textContent = message;
        errorElement.hidden = !message;
    }

    function setSavingState(isSaving) {
        saving = isSaving;

        form.querySelectorAll("input, select, button").forEach(element => {
            if (element.matches("[data-add-session-close]")) {
                element.disabled = isSaving;
                return;
            }

            if (element === saveButton) {
                element.disabled = isSaving || !hasActiveTrainers;
                return;
            }

            element.disabled = isSaving;
        });

        saveButton.classList.toggle("is-saving", isSaving);
        saveButton.setAttribute("aria-busy", String(isSaving));
    }

    async function loadTrainers() {
        if (trainersLoaded || loadingTrainers) {
            return;
        }

        loadingTrainers = true;
        trainerContainer.innerHTML = renderTrainerSkeleton();

        try {
            const trainers = await getAvailableTrainers();

            if (!modal.isConnected) {
                return;
            }

            trainersLoaded = true;
            hasActiveTrainers = trainers.length > 0;

            trainerContainer.innerHTML = `
                <select
                    id="add-session-trainer"
                    name="trainerId"
                    required
                >
                    ${renderTrainerOptions(trainers)}
                </select>
            `;

            saveButton.disabled = trainers.length === 0;
        } catch (error) {
            console.error("Unable to load active trainers:", error);

            if (!modal.isConnected) {
                return;
            }

            trainerContainer.innerHTML = `
                <div class="add-session-trainer-error">
                    <span>Unable to load trainers.</span>
                    <button type="button" data-retry-trainers>
                        Try again
                    </button>
                </div>
            `;
        } finally {
            loadingTrainers = false;
        }
    }

    function openModal() {
        if (saving) return;

        modal.hidden = false;
        document.body.classList.add("modal-open");
        setError("");

        // Focus immediately; don't wait for trainers.
        modal.querySelector("input[name='name']")?.focus();

        // Load trainers independently in the background.
        loadTrainers();
    }

    function closeModal(force = false) {
        if (saving && !force) return;

        modal.hidden = true;
        document.body.classList.remove("modal-open");
        setError("");
        form.reset();
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (saving || !trainersLoaded) {
            return;
        }

        setError("");

        if (!form.reportValidity()) {
            return;
        }

        const formData = new FormData(form);

        const startTime = convertTo24HourTime(
            formData.get("startTime")
        );

        const endTime = convertTo24HourTime(
            formData.get("endTime")
        );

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

            await addSession(weekday, session);

            closeModal(true);

            await onSaved?.();
        } catch (error) {
            console.error("Unable to add session:", error);

            setError(
                error.message || "Unable to save the session. Please try again."
            );
        } finally {
            setSavingState(false);
        }
    }

    function handleModalClick(event) {
        if (
            event.target.matches("[data-add-session-backdrop]") ||
            event.target.closest("[data-add-session-close]")
        ) {
            closeModal();
            return;
        }

        if (event.target.closest("[data-retry-trainers]")) {
            loadTrainers();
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
            form.removeEventListener("submit", handleSubmit);
            modal.removeEventListener("click", handleModalClick);
            document.removeEventListener("keydown", handleKeydown);

            document.body.classList.remove("modal-open");
        }
    };
}
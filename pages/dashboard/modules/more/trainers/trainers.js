
import {
    apiRequest,
    getSessionToken
} from "../../../../../shared/js/auth.js";


export function initTrainers(root) {

    let trainers = [];
    let activeStaff = [];
    let searchQuery = "";
    let dataState = "loading";
    let formMode = null; // "add-staff", "add-independent", "edit"
    let editingTrainerId = null;
    let isSaving = false;
    let errorMessage = "";

    const escapeHtml = value => {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    };

    const getToken = () => getSessionToken();

    async function loadData() {

        dataState = "loading";
        errorMessage = "";
        render();

        try {

            const response = await apiRequest({
                action: "getTrainerManagementData",
                token: getToken()
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message ||
                    "Unable to load trainer data."
                );
            }

            const data = response.data || {};

            trainers = Array.isArray(data.trainers)
                ? data.trainers
                : [];

            activeStaff = Array.isArray(data.activeStaff)
                ? data.activeStaff
                : [];

            dataState = "loaded";

        } catch (error) {

            console.error("Trainer Management:", error);

            dataState = "error";
            errorMessage = error.message ||
                "Unable to load trainer data.";

        }

        render();
    }


    function getFilteredTrainers() {

        const query = searchQuery.toLowerCase();

        return trainers.filter(trainer => {

            if (!query) return true;

            return (
                String(trainer.name || "")
                    .toLowerCase()
                    .includes(query) ||
                String(trainer.phone || "")
                    .toLowerCase()
                    .includes(query)
            );
        });
    }


    function updateSummary() {

        const total = trainers.length;

        const active = trainers.filter(
            trainer => trainer.status === "ACTIVE"
        ).length;

        const inactive = total - active;

        const totalElement = root.querySelector(
            "#trainers-total"
        );

        const activeElement = root.querySelector(
            "#trainers-active"
        );

        const inactiveElement = root.querySelector(
            "#trainers-inactive"
        );

        if (totalElement) totalElement.textContent = total;
        if (activeElement) activeElement.textContent = active;
        if (inactiveElement) inactiveElement.textContent = inactive;
    }


    function renderLoading() {

        return `
            <div class="trainers-loading-grid">
                ${Array.from({ length: 3 }, () => `
                    <div class="trainers-skeleton-card">
                        <div class="trainers-skeleton-line wide"></div>
                        <div class="trainers-skeleton-line medium"></div>
                        <div class="trainers-skeleton-line short"></div>
                    </div>
                `).join("")}
            </div>
        `;
    }


    function renderError() {

        return `
            <div class="trainers-state">
                <div class="trainers-state-icon">!</div>
                <h3>Couldn't load trainers</h3>
                <p>${escapeHtml(errorMessage)}</p>
                <button
                    type="button"
                    class="trainers-primary-button"
                    data-action="retry-load"
                >
                    Try Again
                </button>
            </div>
        `;
    }


    function renderEmpty() {

        const hasSearch = Boolean(searchQuery);

        return `
            <div class="trainers-state">
                <div class="trainers-state-icon">♙</div>
                <h3>
                    ${hasSearch
                ? "No trainers found"
                : "No trainers added yet"}
                </h3>
                <p>
                    ${hasSearch
                ? "Try a different search term."
                : "Add your first trainer to get started."}
                </p>

                ${!hasSearch ? `
                    <button
                        type="button"
                        class="trainers-primary-button"
                        data-action="open-add"
                    >
                        Add Trainer
                    </button>
                ` : ""}
            </div>
        `;
    }


    function renderTrainerCard(trainer) {

        const isActive = trainer.status === "ACTIVE";

        const linked = Boolean(trainer.linkedUserEmail);

        return `
            <article
                class="trainers-card"
                data-trainer-id="${escapeHtml(trainer.trainerId)}"
            >
                <div class="trainers-card-top">

                    <div class="trainers-card-identity">
                        <div class="trainers-avatar">
                            ${escapeHtml(
            (trainer.name || "T")
                .trim()
                .charAt(0)
                .toUpperCase()
        )}
                        </div>

                        <div class="trainers-card-details">
                            <h3>${escapeHtml(trainer.name)}</h3>

                            <span class="trainers-status ${isActive ? "active" : "inactive"
            }">
                                ${isActive ? "Active" : "Inactive"}
                            </span>
                        </div>
                    </div>

                    <span class="trainers-link-type">
                        ${linked
                ? "Linked staff account"
                : "Independent"}
                    </span>

                </div>

                <div class="trainers-card-meta">
                    ${trainer.phone
                ? `
                                <span>
                                    <span class="trainers-meta-label">
                                        Phone
                                    </span>
                                    ${escapeHtml(trainer.phone)}
                                </span>
                            `
                : `
                                <span class="trainers-no-phone">
                                    No phone number added
                                </span>
                            `
            }
                </div>

                <div class="trainers-card-actions">

                    <button
                        type="button"
                        class="trainers-action-button"
                        data-action="edit"
                        data-trainer-id="${escapeHtml(trainer.trainerId)}"
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="trainers-action-button ${isActive ? "trainers-deactivate-button" : ""
            }"
                        data-action="toggle-status"
                        data-trainer-id="${escapeHtml(trainer.trainerId)}"
                        data-status="${isActive ? "ACTIVE" : "INACTIVE"}"
                    >
                        ${isActive ? "Deactivate" : "Activate"}
                    </button>

                </div>
            </article>
        `;
    }


    function renderStaffOptions(selectedEmail = "") {

        if (!activeStaff.length) {
            return `
                <option value="">
                    No active staff accounts available
                </option>
            `;
        }

        return `
            <option value="">Select a staff account</option>

            ${activeStaff.map(staff => `
                <option
                    value="${escapeHtml(staff.email)}"
                    ${staff.email === selectedEmail ? "selected" : ""}
                >
                    ${escapeHtml(staff.name || staff.email)}
                    (${escapeHtml(staff.email)})
                </option>
            `).join("")}
        `;
    }


    function renderForm() {

        if (!formMode) return "";

        const isEdit = formMode === "edit";
        const isStaff = formMode === "add-staff";

        const trainer = isEdit
            ? trainers.find(
                item => item.trainerId === editingTrainerId
            )
            : null;

        if (isEdit && !trainer) {
            formMode = null;
            editingTrainerId = null;
            return "";
        }

        const title = isEdit
            ? "Edit Trainer"
            : "Add Trainer";

        return `
            <div class="trainers-form-panel">

                <div class="trainers-form-heading">
                    <div>
                        <h3>${title}</h3>
                        <p>
                            ${isEdit
                ? "Update the trainer's details."
                : "Enter the trainer's details below."}
                        </p>
                    </div>

                    <button
                        type="button"
                        class="trainers-close-button"
                        data-action="close-form"
                        aria-label="Close form"
                    >
                        &times;
                    </button>
                </div>

                ${!isEdit ? `
                    <div class="trainers-form-type">
                        <button
                            type="button"
                            class="trainers-type-button ${isStaff ? "active" : ""
                }"
                            data-action="select-form-type"
                            data-type="staff"
                            aria-pressed="${isStaff}"
                        >
                            Existing Staff
                        </button>

                        <button
                            type="button"
                            class="trainers-type-button ${!isStaff ? "active" : ""
                }"
                            data-action="select-form-type"
                            data-type="independent"
                            aria-pressed="${!isStaff}"
                        >
                            Independent Trainer
                        </button>
                    </div>
                ` : ""}

                <form id="trainers-form">

                    ${isStaff ? `
                        <div class="trainers-form-field">
                            <label for="trainer-linked-staff">
                                Staff Account
                            </label>

                            <select
                                id="trainer-linked-staff"
                                name="linkedUserEmail"
                                required
                                ${activeStaff.length ? "" : "disabled"}
                            >
                                ${renderStaffOptions()}
                            </select>

                            <small>
                                Only active staff accounts are listed.
                                Each account can be linked to one trainer.
                            </small>
                        </div>
                    ` : ""}

                    <div class="trainers-form-field">
                        <label for="trainer-name">
                            Trainer Name
                        </label>

                        <input
                            id="trainer-name"
                            name="name"
                            type="text"
                            maxlength="100"
                            placeholder="Enter trainer name"
                            value="${escapeHtml(trainer?.name || "")}"
                            required
                        >
                    </div>

                    <div class="trainers-form-field">
                        <label for="trainer-phone">
                            Phone Number
                            <span class="optional-label">Optional</span>
                        </label>

                        <input
                            id="trainer-phone"
                            name="phone"
                            type="tel"
                            maxlength="20"
                            placeholder="Enter phone number"
                            value="${escapeHtml(trainer?.phone || "")}"
                        >
                    </div>

                    ${isEdit && trainer?.linkedUserEmail ? `
                        <div class="trainers-linked-note">
                            <span>Linked to a staff account.</span>
                            <small>
                                The account association cannot be changed here.
                            </small>
                        </div>
                    ` : ""}

                    <div
                        class="trainers-form-error"
                        id="trainers-form-error"
                        role="alert"
                    ></div>

                    <div class="trainers-form-actions">
                        <button
                            type="button"
                            class="trainers-secondary-button"
                            data-action="close-form"
                            ${isSaving ? "disabled" : ""}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            class="trainers-primary-button"
                            ${isSaving ? "disabled" : ""}
                        >
                            ${isSaving
                ? "Saving..."
                : isEdit
                    ? "Save Changes"
                    : "Add Trainer"}
                        </button>
                    </div>

                </form>

            </div>
        `;
    }


    function render() {

        root.innerHTML = `
            <div class="trainers-module">

                <div class="trainers-toolbar">
                    <div class="trainers-search">
                        <span aria-hidden="true">⌕</span>
                        <input
                            type="search"
                            id="trainers-search"
                            placeholder="Search trainers..."
                            value="${escapeHtml(searchQuery)}"
                            aria-label="Search trainers"
                        >
                    </div>

                    <button
                        type="button"
                        class="trainers-primary-button"
                        data-action="open-add"
                        ${dataState !== "loaded" || isSaving ? "disabled" : ""}
                    >
                        + Add Trainer
                    </button>
                </div>

                <div class="trainers-summary-grid">

                    <div class="trainers-summary-card">
                        <span>Total Trainers</span>
                        <strong id="trainers-total">0</strong>
                    </div>

                    <div class="trainers-summary-card">
                        <span>Active</span>
                        <strong id="trainers-active">0</strong>
                    </div>

                    <div class="trainers-summary-card">
                        <span>Inactive</span>
                        <strong id="trainers-inactive">0</strong>
                    </div>

                </div>

                ${renderForm()}

                <div class="trainers-content">

                    ${dataState === "loading"
                ? renderLoading()
                : dataState === "error"
                    ? renderError()
                    : getFilteredTrainers().length
                        ? `
                                    <div class="trainers-card-grid">
                                        ${getFilteredTrainers()
                            .map(renderTrainerCard)
                            .join("")}
                                    </div>
                                `
                        : renderEmpty()
            }

                </div>

            </div>
        `;

        updateSummary();
    }


    function openAddForm(type = "independent") {

        if (isSaving) return;

        formMode = type === "staff"
            ? "add-staff"
            : "add-independent";

        editingTrainerId = null;
        render();

        root.querySelector("#trainer-name")?.focus();
    }


    function openEditForm(trainerId) {

        if (isSaving) return;

        const trainer = trainers.find(
            item => item.trainerId === trainerId
        );

        if (!trainer) return;

        formMode = "edit";
        editingTrainerId = trainerId;

        render();

        root.querySelector("#trainer-name")?.focus();
    }


    function closeForm() {

        if (isSaving) return;

        formMode = null;
        editingTrainerId = null;

        render();
    }


    async function handleSubmit(event) {

        event.preventDefault();

        if (isSaving) return;

        const form = event.target;

        const name = form.elements.name.value.trim();
        const phone = form.elements.phone.value.trim();

        const errorElement = root.querySelector(
            "#trainers-form-error"
        );

        if (!name) {
            errorElement.textContent = "Trainer name is required.";
            return;
        }

        if (
            phone &&
            !/^[0-9+\-\s()]{7,20}$/.test(phone)
        ) {
            errorElement.textContent = "Enter a valid phone number.";
            return;
        }

        const isEdit = formMode === "edit";
        const isStaff = formMode === "add-staff";

        const linkedUserEmail = isStaff
            ? form.elements.linkedUserEmail.value
            : "";

        if (isStaff && !linkedUserEmail) {
            errorElement.textContent =
                "Please select a staff account.";
            return;
        }

        isSaving = true;

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Saving...";
        }

        try {

            const payload = isEdit
                ? {
                    action: "updateTrainer",
                    token: getToken(),
                    trainerId: editingTrainerId,
                    name,
                    phone
                }
                : {
                    action: "createTrainer",
                    token: getToken(),
                    name,
                    phone,
                    linkedUserEmail
                };

            const response = await apiRequest(payload);

            if (!response.success) {
                throw new Error(
                    response.error?.message ||
                    "Unable to save trainer."
                );
            }

            formMode = null;
            editingTrainerId = null;
            isSaving = false;

            await loadData();

        } catch (error) {

            console.error("Save trainer:", error);

            isSaving = false;

            const formError = root.querySelector(
                "#trainers-form-error"
            );

            if (formError) {
                formError.textContent =
                    error.message || "Unable to save trainer.";
            }

            const submitButton = root.querySelector(
                '#trainers-form button[type="submit"]'
            );

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent =
                    formMode === "edit" ? "Save Changes" : "Add Trainer";
            }
        }
    }


    async function handleToggleStatus(button) {

        if (isSaving) return;

        const trainerId = button.dataset.trainerId;
        const currentStatus = button.dataset.status;

        const newStatus = currentStatus === "ACTIVE"
            ? "INACTIVE"
            : "ACTIVE";

        const trainer = trainers.find(
            item => item.trainerId === trainerId
        );

        if (!trainer) return;

        const message = newStatus === "INACTIVE"
            ? `Deactivate ${trainer.name}? The system will check for active bookings scheduled today or in the future.`
            : `Activate ${trainer.name}?`;

        if (!window.confirm(message)) return;

        isSaving = true;
        render();

        try {

            const response = await apiRequest({
                action: "updateTrainerStatus",
                token: getToken(),
                trainerId,
                status: newStatus
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message ||
                    "Unable to update trainer status."
                );
            }

            isSaving = false;
            await loadData();

        } catch (error) {

            console.error("Update trainer status:", error);

            isSaving = false;

            // Preserve the current list and show the backend error.
            render();

            showActionError(
                error.message || "Unable to update trainer status."
            );
        }
    }


    function showActionError(message) {

        let element = root.querySelector(
            "#trainers-action-error"
        );

        if (!element) {

            element = document.createElement("div");
            element.id = "trainers-action-error";
            element.className = "trainers-action-error";
            element.setAttribute("role", "alert");

            const module = root.querySelector(".trainers-module");

            module?.prepend(element);
        }

        if (element) {
            element.textContent = message;
        }
    }


    function handleClick(event) {

        const button = event.target.closest("[data-action]");

        if (!button || !root.contains(button)) return;

        const action = button.dataset.action;

        switch (action) {

            case "retry-load":
                loadData();
                break;

            case "open-add":
                openAddForm();
                break;

            case "close-form":
                closeForm();
                break;

            case "select-form-type":
                openAddForm(
                    button.dataset.type
                );
                break;

            case "edit":
                openEditForm(button.dataset.trainerId);
                break;

            case "toggle-status":
                handleToggleStatus(button);
                break;
        }
    }


    function handleInput(event) {

        if (event.target.id !== "trainers-search") return;

        const input = event.target;
        const cursorPosition = input.selectionStart;

        searchQuery = input.value.trim().toLowerCase();

        const content = root.querySelector(
            ".trainers-content"
        );

        if (!content) return;

        const filtered = getFilteredTrainers();

        content.innerHTML = filtered.length
            ? `
                <div class="trainers-card-grid">
                    ${filtered.map(renderTrainerCard).join("")}
                </div>
            `
            : renderEmpty();

        // Keep the search field and its cursor untouched.
        const currentInput = root.querySelector(
            "#trainers-search"
        );

        currentInput?.setSelectionRange(
            cursorPosition,
            cursorPosition
        );
    }


    root.addEventListener("click", handleClick);
    root.addEventListener("input", handleInput);
    root.addEventListener("submit", handleSubmit);

    render();
    loadData();

    return {
        refresh() {
            return loadData();
        }
    };
}

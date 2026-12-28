import {
    validateActiveTrainer
} from "../../../../../../../../domain/trainer/trainer-service.js";

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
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

export function renderSessionListSkeleton() {
    return `
        <div class="day-session-list day-session-skeleton-list">
            ${Array.from({ length: 3 }, () => `
                <article class="day-session-item day-session-skeleton">

                    <!-- Session name and actions -->
                    <div class="day-session-top">
                        <div class="skeleton-line skeleton-session-name"></div>

                        <div class="day-session-actions">
                            <div class="day-session-action skeleton-icon"></div>
                            <div class="day-session-action skeleton-icon"></div>
                        </div>
                    </div>

                    <!-- Session details -->
                    <div class="day-session-details">

                        <div class="day-session-detail">
                            <span class="day-session-detail-icon">
                                ${icon("clock")}
                            </span>
                            <div class="skeleton-line skeleton-session-time"></div>
                        </div>

                        <div class="day-session-detail">
                            <span class="day-session-detail-icon">
                                ${icon("trainer")}
                            </span>
                            <div class="skeleton-line skeleton-session-trainer"></div>
                        </div>

                    </div>

                    <!-- Price -->
                    <div class="day-session-footer">
                        <div class="day-session-price">
                            ${icon("rupee")}
                            <div class="skeleton-line skeleton-session-price"></div>
                        </div>
                    </div>

                </article>
            `).join("")}
        </div>
    `;
}

function icon(name) {
    const icons = {
        clock: `
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
            </svg>
        `,
        trainer: `
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="8" r="5" />
                <path d="M20 21a8 8 0 0 0-16 0" />
            </svg>
        `,
        rupee: `
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="m14 20-8-8h4c5.333 0 5.333-8 0-8" />
                <path d="M6 4h12" />
                <path d="M6 8h12" />
            </svg>
        `,
        edit: `
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M13 21h8" />
                <path
                    d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
            </svg>
        `,
        delete: `
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                <path d="M3 6h18" />
                <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
        `
    };

    return icons[name];
}

export async function loadSessionTrainerNames(container, sessions) {
    // Get unique trainer IDs to avoid duplicate requests.
    const trainerIds = [
        ...new Set(
            sessions
                .map(session => session.trainerId)
                .filter(Boolean)
        )
    ];

    await Promise.all(

        trainerIds.map(async trainerId => {
            let trainerName = "Trainer not available";

            try {
                const trainer = await validateActiveTrainer(trainerId);

                trainerName = trainer?.name || trainerName;
            } catch (error) {
                console.error(
                    `Failed to load trainer ${trainerId}:`,
                    error
                );
            }

            // Update every session card assigned to this trainer.
            const trainerElements = container.querySelectorAll(
                ".day-session-trainer-name"
            );

            trainerElements.forEach(element => {
                if (element.dataset.trainerId === trainerId) {
                    element.textContent = trainerName;
                    element.classList.remove("is-loading");
                }
            });
        })
    );
}

export function renderSessionList(sessions, { isDisabled = false } = {}) {
    if (!sessions.length) {
        return `
            <div class="day-empty-state">
                <p>No sessions added for this day yet.</p>
            </div>
        `;
    }

    return `
        <div class="day-session-list">
            ${sessions.map(session => `
                    <article
                        class="day-session-item${isDisabled ? " day-session-item-disabled" : ""}"
                        data-session-id="${escapeHTML(session.id)}"
                        ${isDisabled ? 'aria-disabled="true"' : ""}
                    >
                    <div class="day-session-top">
                        <h3 class="day-session-name">
                            ${escapeHTML(session.name)}
                        </h3>

                        <div class="day-session-actions">
                            <button
                                type="button"
                                class="day-session-action day-session-edit"
                                data-session-action="edit"
                                aria-label="Edit ${escapeHTML(session.name)}"
                                title="Edit session"
                                ${isDisabled ? "disabled" : ""}
                            >
                                ${icon("edit")}
                            </button>
                                        
                            <button
                                type="button"
                                class="day-session-action day-session-delete"
                                data-session-action="delete"
                                aria-label="Delete ${escapeHTML(session.name)}"
                                title="Delete session"
                                ${isDisabled ? "disabled" : ""}
                            >
                                ${icon("delete")}
                            </button>
                        </div>
                    </div>

                    <div class="day-session-details">
                        <div class="day-session-detail">
                            <span class="day-session-detail-icon">
                                ${icon("clock")}
                            </span>

                            <span>
                                ${escapeHTML(formatTime12Hour(session.startTime))}
                                – ${escapeHTML(formatTime12Hour(session.endTime))}
                            </span>
                        </div>

                        <div class="day-session-detail">
                            <span class="day-session-detail-icon">
                                ${icon("trainer")}
                            </span>
                                    
                            ${
                                session.trainerId
                                    ? `
                                        <span
                                            class="day-session-trainer-name is-loading"
                                            data-trainer-id="${escapeHTML(session.trainerId)}"
                                            aria-label="Loading trainer name"
                                        ></span>
                                    `
                                    : `
                                        <span class="day-session-trainer-name">
                                            Trainer not assigned
                                        </span>
                                    `
                            }
                        </div>
                    </div>

                    <div class="day-session-footer">
                        <div class="day-session-price">
                            ${icon("rupee")}
                            <span>${escapeHTML(session.price)}</span>
                        </div>
                    </div>
                </article>
            `).join("")}
        </div>
    `;
}

export function renderSessionListError() {
    return `
        <div class="day-error">
            <p>Unable to load sessions.</p>

            <button type="button" data-retry-day>
                Try again
            </button>
        </div>
    `;
}

export function initializeSessionList(container, {
    onRetry,
    onEdit,
    onDelete
} = {}) {
    function handleClick(event) {
        const retryButton = event.target.closest("[data-retry-day]");

        if (retryButton && container.contains(retryButton)) {
            onRetry?.();
            return;
        }

        const editButton = event.target.closest(
            '[data-session-action="edit"]'
        );

        if (editButton && container.contains(editButton)) {
            const sessionCard = editButton.closest("[data-session-id]");
            const sessionId = sessionCard?.dataset.sessionId;

            if (sessionId) onEdit?.(sessionId);
            return;
        }

        const deleteButton = event.target.closest(
            '[data-session-action="delete"]'
        );

        if (deleteButton && container.contains(deleteButton)) {
            const sessionCard = deleteButton.closest("[data-session-id]");
            const sessionId = sessionCard?.dataset.sessionId;

            if (sessionId) onDelete?.(sessionId);
        }
    }

    container.addEventListener("click", handleClick);

    return {
        cleanup() {
            container.removeEventListener("click", handleClick);
        }
    };
}

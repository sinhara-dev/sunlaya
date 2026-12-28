
import {
    closeDay,
    reopenDay
} from "../../../../../../../../domain/override/override-service.js";


export function renderCloseDayModal() {
    return `
        <div
            class="close-day-modal"
            data-close-day-modal
            hidden
            aria-hidden="true"
        >
            <div
                class="close-day-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="close-day-title"
            >
                <div class="close-day-header">
                    <h3 id="close-day-title" data-close-day-title>
                        Close this day?
                    </h3>
                </div>

                <div class="close-day-content">
                    <p data-close-day-message></p>

                    <div
                        class="close-day-error"
                        data-close-day-error
                        role="alert"
                        hidden
                    ></div>
                </div>

                <div class="close-day-actions">
                    <button
                        type="button"
                        class="close-day-cancel"
                        data-close-day-cancel
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        class="close-day-confirm"
                        data-close-day-confirm
                    >
                        Close Day
                    </button>
                </div>
            </div>
        </div>
    `;
}


export function initializeCloseDay(container, {
    date,
    onChanged
} = {}) {
    const toggleButton = container.querySelector("[data-toggle-day]");
    const modal = container.querySelector("[data-close-day-modal]");

    if (!toggleButton || !modal || !date) {
        return;
    }

    const title = modal.querySelector("[data-close-day-title]");
    const message = modal.querySelector("[data-close-day-message]");
    const error = modal.querySelector("[data-close-day-error]");
    const cancelButton = modal.querySelector("[data-close-day-cancel]");
    const confirmButton = modal.querySelector("[data-close-day-confirm]");

    let isCurrentlyClosed = false;
    let isSubmitting = false;

    function setSubmitting(submitting) {
        isSubmitting = submitting;

        cancelButton.disabled = submitting;
        confirmButton.disabled = submitting;

        confirmButton.textContent = submitting
            ? "Please wait..."
            : isCurrentlyClosed
                ? "Open Day"
                : "Close Day";
    }

    function close() {
        if (isSubmitting) {
            return;
        }

        modal.hidden = true;
        modal.setAttribute("aria-hidden", "true");
        document.body.classList.remove("modal-open");
    }

    function open(closed) {
        if (isSubmitting) {
            return;
        }

        isCurrentlyClosed = closed;

        title.textContent = closed
            ? "Reopen this day?"
            : "Close this day?";

        message.textContent = closed
            ? `Sessions scheduled for ${date} will become available for management again.`
            : `This will make sessions scheduled for ${date} unavailable. Existing sessions will be preserved.`;

        error.hidden = true;
        error.textContent = "";

        confirmButton.textContent = closed
            ? "Open Day"
            : "Close Day";

        modal.hidden = false;
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");

        cancelButton.focus();
    }

    async function confirm() {
        if (isSubmitting) {
            return;
        }

        error.hidden = true;
        error.textContent = "";

        setSubmitting(true);

        try {
            if (isCurrentlyClosed) {
                await reopenDay(date);
            } else {
                await closeDay(date);
            }

            modal.hidden = true;
            modal.setAttribute("aria-hidden", "true");
            document.body.classList.remove("modal-open");

            await onChanged?.();

        } catch (exception) {
            console.error("Unable to update date availability:", exception);

            error.textContent = exception.message
                || "Unable to update this date. Please try again.";

            error.hidden = false;

        } finally {
            setSubmitting(false);
        }
    }

    function handleClick(event) {
        if (event.target === modal || event.target.closest("[data-close-day-cancel]")) {
            close();
            return;
        }

        if (event.target.closest("[data-close-day-confirm]")) {
            confirm();
        }
    }

    function handleToggleClick() {
        open(isCurrentlyClosed);
    }

    function handleKeydown(event) {
        if (event.key === "Escape" && !modal.hidden) {
            close();
        }
    }

    toggleButton.addEventListener("click", handleToggleClick);
    modal.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKeydown);

    return {
        setClosed(closed) {
            isCurrentlyClosed = Boolean(closed);
        },

        cleanup() {
            toggleButton.removeEventListener("click", handleToggleClick);
            modal.removeEventListener("click", handleClick);
            document.removeEventListener("keydown", handleKeydown);

            document.body.classList.remove("modal-open");
        }
    };
}

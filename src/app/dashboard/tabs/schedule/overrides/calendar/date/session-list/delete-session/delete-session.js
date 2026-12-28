import { deleteSession } from "../../../../../../../../../domain/timetable/timetable-service.js";

export function renderDeleteSessionModal() {
    return `
        <div
            class="delete-session-modal"
            data-delete-session-modal
            hidden
            aria-hidden="true"
        >
            <div class="delete-session-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-session-title">

                <div class="delete-session-header">
                    <h2 id="delete-session-title">Delete session?</h2>
                    <p>
                        Are you sure you want to delete this session?
                    </p>
                </div>

                <div class="delete-session-info">
                    <span class="delete-session-info-label">Session</span>
                    <strong data-delete-session-name></strong>
                </div>

                <p class="delete-session-warning">
                    This session will no longer appear in the timetable.
                    This action cannot be undone from here.
                </p>

                <p
                    class="delete-session-error"
                    data-delete-session-error
                    role="alert"
                    hidden
                ></p>

                <div class="delete-session-actions">
                    <button
                        type="button"
                        class="delete-session-cancel"
                        data-delete-session-cancel
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        class="delete-session-confirm"
                        data-delete-session-confirm
                    >
                        Delete session
                    </button>
                </div>

            </div>
        </div>
    `;
}

export function initializeDeleteSession(container, {
    weekday,
    onDeleted
} = {}) {
    const modal = container.querySelector("[data-delete-session-modal]");
    const sessionName = modal.querySelector("[data-delete-session-name]");
    const errorElement = modal.querySelector("[data-delete-session-error]");
    const cancelButton = modal.querySelector("[data-delete-session-cancel]");
    const confirmButton = modal.querySelector("[data-delete-session-confirm]");

    let currentSession = null;
    let isDeleting = false;

    function open(session) {
        if (!session || isDeleting) return;

        currentSession = session;

        sessionName.textContent = session.name;
        errorElement.textContent = "";
        errorElement.hidden = true;

        confirmButton.disabled = false;
        confirmButton.textContent = "Delete session";

        modal.hidden = false;
        modal.setAttribute("aria-hidden", "false");

        document.body.classList.add("modal-open");

        cancelButton.focus();
    }

    function close() {
        if (isDeleting) return;

        modal.hidden = true;
        modal.setAttribute("aria-hidden", "true");

        document.body.classList.remove("modal-open");

        currentSession = null;
    }

    function setDeletingState(deleting) {
        isDeleting = deleting;

        confirmButton.disabled = deleting;
        cancelButton.disabled = deleting;

        confirmButton.textContent = deleting
            ? "Deleting..."
            : "Delete session";
    }

    async function handleConfirm() {
        if (!currentSession || isDeleting) return;

        setDeletingState(true);

        errorElement.hidden = true;
        errorElement.textContent = "";

        try {
            await deleteSession(weekday, currentSession.id);

            modal.hidden = true;
            modal.setAttribute("aria-hidden", "true");
            document.body.classList.remove("modal-open");

            currentSession = null;

            onDeleted?.();

        } catch (error) {
            console.error("Unable to delete session:", error);

            errorElement.textContent =
                error.message || "Unable to delete this session. Please try again.";

            errorElement.hidden = false;

        } finally {
            setDeletingState(false);
        }
    }

    function handleClick(event) {
        if (event.target === modal) {
            close();
            return;
        }

        if (event.target.closest("[data-delete-session-cancel]")) {
            close();
            return;
        }

        if (event.target.closest("[data-delete-session-confirm]")) {
            handleConfirm();
        }
    }

    function handleKeydown(event) {
        if (
            event.key === "Escape" &&
            !modal.hidden &&
            !isDeleting
        ) {
            close();
        }
    }

    modal.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKeydown);

    return {
        open,

        cleanup() {
            modal.removeEventListener("click", handleClick);
            document.removeEventListener("keydown", handleKeydown);
            document.body.classList.remove("modal-open");
        }
    };
}
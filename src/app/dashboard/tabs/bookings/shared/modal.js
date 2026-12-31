
let activeModal = null;

export function openModal({
    title = "",
    content = "",
    className = "",
    closeOnBackdrop = true,
    showCloseButton = true,
    onClose = null
} = {}) {
    if (activeModal) {
        activeModal.close();
    }

    const overlay = document.createElement("div");
    overlay.className = "booking-modal-overlay";

    const modal = document.createElement("section");
    modal.className = `booking-modal ${className}`;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");

    if (title) {
        modal.setAttribute("aria-label", title);
    }

    modal.innerHTML = `
        <div class="booking-modal-header">
            <h2 class="booking-modal-title"></h2>

            ${showCloseButton
                ? `
                    <button
                        type="button"
                        class="booking-modal-close"
                        aria-label="Close dialog"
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
                            <path d="m18 6-12 12M6 6l12 12"/>
                        </svg>
                    </button>
                `
                : ""
            }
        </div>

        <div class="booking-modal-content"></div>
    `;

    modal.querySelector(".booking-modal-title").textContent = title;
    modal.querySelector(".booking-modal-content").innerHTML = content;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const contentElement = modal.querySelector(".booking-modal-content");
    const closeButton = modal.querySelector(".booking-modal-close");

    const previouslyFocusedElement = document.activeElement;

    function handleKeydown(event) {
        if (event.key === "Escape") {
            close();
        }
    }

    function handleBackdropClick(event) {
        if (closeOnBackdrop && event.target === overlay) {
            close();
        }
    }

    function close() {
        if (activeModal?.overlay !== overlay) {
            return;
        }

        document.removeEventListener("keydown", handleKeydown);
        overlay.removeEventListener("click", handleBackdropClick);

        overlay.remove();

        activeModal = null;

        previouslyFocusedElement?.focus?.();

        onClose?.();
    }

    closeButton?.addEventListener("click", close);
    document.addEventListener("keydown", handleKeydown);
    overlay.addEventListener("click", handleBackdropClick);

    activeModal = {
        overlay,
        modal,
        contentElement,
        close
    };

    closeButton?.focus();

    return {
        overlay,
        modal,
        contentElement,
        close,

        setContent(newContent) {
            contentElement.innerHTML = newContent;
        }
    };
}

export function closeModal() {
    activeModal?.close();
}

export function getActiveModal() {
    return activeModal;
}

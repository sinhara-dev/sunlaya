import {
    cancelBooking
} from "../../../../domain/booking/booking-service.js";


export function initializeBookingCancellation({
    page,
    overlay,
    getBookings,
    onBookingCancelled
}) {
    let selectedBooking = null;
    let isCancelling = false;

    const confirmButton = overlay.querySelector(
        "[data-action='confirm-cancel']"
    );

    const closeButton = overlay.querySelector(
        "[data-action='close-cancel-dialog']"
    );

    const dialog = overlay.querySelector(".booking-cancel-dialog");

    let errorMessage = overlay.querySelector(
        ".booking-cancel-error"
    );

    if (!errorMessage) {
        errorMessage = document.createElement("p");
        errorMessage.className = "booking-cancel-error";
        errorMessage.setAttribute("role", "alert");
        errorMessage.setAttribute("aria-live", "assertive");

        const actions = overlay.querySelector(
            ".booking-cancel-actions"
        );

        if (actions) {
            actions.before(errorMessage);
        } else {
            dialog?.append(errorMessage);
        }
    }

    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.hidden = false;
    }

    function clearError() {
        errorMessage.textContent = "";
        errorMessage.hidden = true;
    }

    function setBusy(busy) {
        confirmButton.disabled = busy;
        closeButton.disabled = busy;

        confirmButton.textContent = busy
            ? "Cancelling..."
            : "Confirm Cancellation";
    }

    function closeCancelDialog(force = false) {
        if (isCancelling && !force) return;

        overlay.hidden = true;
        selectedBooking = null;

        clearError();

        confirmButton.disabled = true;
        confirmButton.textContent = "Confirm Cancellation";
        closeButton.disabled = false;
    }

    function openCancelDialog(bookingId) {
        if (isCancelling) return;

        const bookings = getBookings();

        selectedBooking = bookings.find(
            booking => booking.bookingId === bookingId
        );

        if (
            !selectedBooking ||
            selectedBooking.status !== "CONFIRMED"
        ) {
            selectedBooking = null;
            return;
        }

        clearError();

        confirmButton.disabled = false;
        closeButton.disabled = false;
        confirmButton.textContent = "Confirm Cancellation";

        overlay.hidden = false;

        closeButton.focus();
    }

    async function handleConfirmCancellation() {
        if (isCancelling || !selectedBooking) return;

        const booking = selectedBooking;

        if (
            typeof booking.cancellationSecret !== "string" ||
            !booking.cancellationSecret
        ) {
            showError(
                "Cancellation details are missing from this device. Please contact Sunlaya for assistance."
            );
            return;
        }

        isCancelling = true;
        clearError();
        setBusy(true);

        try {
            const cancelledBooking = await cancelBooking({
                bookingId: booking.bookingId,
                date: booking.date,
                sessionId: booking.sessionId,
                cancellationSecret: booking.cancellationSecret
            });

            onBookingCancelled?.(cancelledBooking);

            closeCancelDialog(true);
        } catch (error) {
            console.error(
                "Unable to cancel booking:",
                error
            );

            showError(
                error.message ||
                "Unable to cancel this booking. Please try again."
            );
        } finally {
            isCancelling = false;

            if (!overlay.hidden) {
                setBusy(false);
            }
        }
    }

    function handleClick(event) {
        const button = event.target.closest("button[data-action]");

        if (!button || !page.contains(button)) return;

        if (button.dataset.action === "cancel-booking") {
            openCancelDialog(button.dataset.bookingId);
            return;
        }

        if (button.dataset.action === "close-cancel-dialog") {
            closeCancelDialog();
            return;
        }

        if (button.dataset.action === "confirm-cancel") {
            void handleConfirmCancellation();
        }
    }

    function handleOverlayClick(event) {
        if (event.target === overlay) {
            closeCancelDialog();
        }
    }

    function handleKeydown(event) {
        if (
            event.key === "Escape" &&
            !overlay.hidden &&
            !isCancelling
        ) {
            closeCancelDialog();
        }
    }

    page.addEventListener("click", handleClick);
    overlay.addEventListener("click", handleOverlayClick);
    document.addEventListener("keydown", handleKeydown);

    return function cleanupBookingCancellation() {
        page.removeEventListener("click", handleClick);
        overlay.removeEventListener("click", handleOverlayClick);
        document.removeEventListener("keydown", handleKeydown);

        isCancelling = false;
        overlay.hidden = true;
        selectedBooking = null;
    };
}

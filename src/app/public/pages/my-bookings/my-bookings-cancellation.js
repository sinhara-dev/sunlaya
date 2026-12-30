
export function initializeBookingCancellation({
    page,
    overlay,
    getBookings
}) {
    let selectedBooking = null;

    function closeCancelDialog() {
        overlay.hidden = true;
        selectedBooking = null;
    }

    function openCancelDialog(bookingId) {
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

        overlay.hidden = false;

        overlay.querySelector(
            "[data-action='close-cancel-dialog']"
        ).focus();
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
        }
    }

    function handleOverlayClick(event) {
        if (event.target === overlay) {
            closeCancelDialog();
        }
    }

    function handleKeydown(event) {
        if (event.key === "Escape" && !overlay.hidden) {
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

        closeCancelDialog();
    };
}

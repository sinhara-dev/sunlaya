import {
    cancelStaffBooking
} from "../../../../../domain/booking/staff-booking-service.js";

import {
    renderCancelBookingModal,
    renderCancelBookingDetails
} from "./cancel-booking-view.js";

export function initializeCancelBooking({
    onCancelled
} = {}) {
    const root = document.createElement("div");

    root.innerHTML = renderCancelBookingModal();

    document.body.appendChild(root);

    const backdrop = root.querySelector(
        "[data-cancel-booking-backdrop]"
    );

    const detailsContainer = root.querySelector(
        "[data-cancel-booking-details]"
    );

    const errorContainer = root.querySelector(
        "[data-cancel-booking-error]"
    );

    const confirmButton = root.querySelector(
        "[data-cancel-booking-confirm]"
    );

    let selectedBooking = null;
    let isCancelling = false;
    let destroyed = false;

    function showError(message) {
        errorContainer.textContent = message;
        errorContainer.hidden = false;
    }

    function clearError() {
        errorContainer.textContent = "";
        errorContainer.hidden = true;
    }

    function open(booking) {
        if (destroyed || !booking) {
            return;
        }

        selectedBooking = booking;
        clearError();

        detailsContainer.innerHTML =
            renderCancelBookingDetails(booking);

        backdrop.hidden = false;
    }

    function close() {
        if (isCancelling) {
            return;
        }

        backdrop.hidden = true;
        selectedBooking = null;
        clearError();
    }

    async function handleConfirm() {
        if (
            isCancelling ||
            !selectedBooking
        ) {
            return;
        }

        const bookingId =
            selectedBooking.bookingId ??
            selectedBooking.id;

        if (!bookingId) {
            showError("Booking ID is missing. Unable to cancel.");
            return;
        }

        isCancelling = true;
        confirmButton.disabled = true;
        clearError();

        try {
            await cancelStaffBooking({ bookingId });

            const cancelledBooking = selectedBooking;

            backdrop.hidden = true;
            selectedBooking = null;

            try {
                await onCancelled?.({
                    booking: cancelledBooking,
                    date: cancelledBooking.date
                });
            } catch (error) {
                console.error(
                    "[Bookings] Booking cancelled, but the view could not refresh.",
                    error
                );
            }
        } catch (error) {
            console.error(
                "[Bookings] Could not cancel booking.",
                error
            );

            showError(
                error.message || "Unable to cancel this booking. Please try again."
            );
        } finally {
            isCancelling = false;
            confirmButton.disabled = false;
        }
    }

    function handleCloseClick() {
        close();
    }

    function handleBackdropClick(event) {
        if (event.target === backdrop) {
            close();
        }
    }

    function handleKeydown(event) {
        if (event.key === "Escape" && !backdrop.hidden) {
            close();
        }
    }

    confirmButton.addEventListener(
        "click",
        handleConfirm
    );

    backdrop.addEventListener(
        "click",
        handleBackdropClick
    );

    root.querySelectorAll("[data-cancel-booking-close]")
        .forEach(button => {
            button.addEventListener("click", handleCloseClick);
        });

    document.addEventListener("keydown", handleKeydown);

    return {
        open,
        close,

        destroy() {
            if (destroyed) {
                return;
            }

            destroyed = true;

            confirmButton.removeEventListener(
                "click",
                handleConfirm
            );

            backdrop.removeEventListener(
                "click",
                handleBackdropClick
            );

            root.querySelectorAll("[data-cancel-booking-close]")
                .forEach(button => {
                    button.removeEventListener(
                        "click",
                        handleCloseClick
                    );
                });

            document.removeEventListener(
                "keydown",
                handleKeydown
            );

            root.remove();
        }
    };
}


import {
    getTrainerById
} from "../../../../../domain/trainer/trainer-service.js";

import {
    createBooking,
    validateSessionAvailability
} from "../../../../../domain/booking/booking-service.js";

import {
    renderSessionSummary,
    renderSessionSummarySkeleton,
    renderBookingSuccess
} from "./customer-view.js";

import {
    renderCustomerForm,
    saveCustomerDetails,
    validateCustomerDetails,
    getCustomerFormDetails,
    setCustomerFormLoading,
    showCustomerFormErrors
} from "./customer-form.js";

const MY_BOOKINGS_KEY = "sunlaya_my_bookings";

function saveLocalBooking(booking) {
    try {
        const existing = JSON.parse(
            localStorage.getItem(MY_BOOKINGS_KEY) || "[]"
        );

        const bookings = Array.isArray(existing) ? existing : [];

        bookings.unshift(booking);

        localStorage.setItem(
            MY_BOOKINGS_KEY,
            JSON.stringify(bookings)
        );
    } catch (error) {
        console.error("Failed to save local booking:", error);
    }
}

function formatDate(date) {
    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date(`${date}T00:00:00`));
}

function formatPrice(price) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(price);
}

export function initializeBookingCustomer(
    section,
    onBookingSuccess
) {
    const summaryContainer = section.querySelector(
        "#booking-selected-session"
    );

    const formContainer = section.querySelector(
        "#booking-form-container"
    );

    const resultContainer = section.querySelector(
        "#booking-result"
    );

    let selectedSession = null;
    let selectedDate = null;
    let selectionRequestId = 0;
    let submitting = false;
    let destroyed = false;

    function reset() {
        selectionRequestId++;

        selectedSession = null;
        selectedDate = null;

        section.hidden = true;

        summaryContainer.innerHTML = "";
        formContainer.innerHTML = "";
        resultContainer.innerHTML = "";
        resultContainer.hidden = true;
    }

    function showForm() {
        formContainer.innerHTML = renderCustomerForm();

        const form = formContainer.querySelector(
            "#customer-booking-form"
        );

        form.addEventListener("submit", handleSubmit);
    }

    async function showSession({ date, session }) {
        if (submitting) {
            return;
        }
        const requestId = ++selectionRequestId;

        selectedDate = date;
        selectedSession = session;

        section.hidden = false;

        summaryContainer.innerHTML = renderSessionSummarySkeleton();

        resultContainer.innerHTML = "";
        resultContainer.hidden = true;

        showForm();

        try {
            const trainer = await getTrainerById(session.trainerId);

            if (
                destroyed ||
                requestId !== selectionRequestId
            ) {
                return;
            }

            const formattedDate = formatDate(date);
            const formattedPrice = formatPrice(session.price);

            summaryContainer.innerHTML = renderSessionSummary({
                sessionName: session.name,
                trainerName: trainer.name,
                date: formattedDate,
                startTime: session.startTime,
                endTime: session.endTime,
                price: formattedPrice
            });

        } catch (error) {
            if (
                destroyed ||
                requestId !== selectionRequestId
            ) {
                return;
            }

            console.error("Failed to load session details:", error);

            summaryContainer.innerHTML = `
                <p class="booking-error-message">
                    We couldn't load this session's details.
                    Please select another session or try again.
                </p>
            `;
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (submitting || !selectedSession || !selectedDate) {
            return;
        }

        const form = event.currentTarget;
        const customer = getCustomerFormDetails(form);

        const errors = validateCustomerDetails(customer);

        showCustomerFormErrors(form, errors);

        if (Object.keys(errors).length > 0) {
            const firstInvalidField = form.querySelector(".has-error");

            firstInvalidField?.focus();

            return;
        }

        submitting = true;

        const requestId = selectionRequestId;

        const submitButton = form.querySelector(
            "#customer-submit-button"
        );

        const originalButtonLabel = submitButton.querySelector(
            ".customer-submit-label"
        );

        setCustomerFormLoading(form, true);

        try {
            // Refresh availability only when the displayed UI indicates
            // that an overlapping alternative is still enabled.
            if (selectedSession.requiresFreshAvailabilityCheck) {
                await validateSessionAvailability(
                    selectedDate,
                    selectedSession
                );
            }

            const booking = await createBooking({
                date: selectedDate,
                session: selectedSession,
                customer
            });

            // Always persist successful bookings, even if the screen has changed.
            saveCustomerDetails(customer);

            saveLocalBooking({
                bookingId: booking.bookingId,
                cancellationSecret: booking.cancellationSecret,
                date: booking.date,
                sessionId: booking.sessionId,
                sessionName: booking.sessionName,
                trainerId: booking.trainerId,
                startTime: booking.startTime,
                endTime: booking.endTime,
                price: booking.price,
                customerName: customer.name,
                customerPhone: customer.phone,
                place: customer.place,
                createdAt: booking.createdAt
            });

            onBookingSuccess?.(booking);

            // Only update the screen if this is still the selected session.
            if (destroyed || requestId !== selectionRequestId) {
                return;
            }

            summaryContainer.innerHTML = "";

            formContainer.innerHTML = renderBookingSuccess({
                sessionName: booking.sessionName,
                date: formatDate(booking.date)
            });

            resultContainer.hidden = true;

        } catch (error) {
            if (destroyed || requestId !== selectionRequestId) {
                return;
            }

            console.error("Booking failed:", error);

            resultContainer.textContent =
                error.message ||
                "We couldn't complete your booking. Please try again.";

            resultContainer.hidden = false;

        } finally {
            submitting = false;

            if (!destroyed && requestId === selectionRequestId) {
                const currentForm = formContainer.querySelector(
                    "#customer-booking-form"
                );

                if (currentForm) {
                    setCustomerFormLoading(currentForm, false);
                }
            }
        }
    }

    return {
        showSession,
        reset,

        cleanup() {
            destroyed = true;
            selectionRequestId++;
        }
    };
}

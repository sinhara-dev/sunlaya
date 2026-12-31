import {
    createStaffBooking
} from "../../../../../domain/booking/staff-booking-service.js";

import {
    initializeCustomerSuggestions
} from "../customers/customers.js";

import {
    renderCreateBookingModal,
    renderSelectedSession
} from "./create-booking-view.js";

function isContactPickerSupported() {
    return (
        window.isSecureContext &&
        "contacts" in navigator &&
        typeof navigator.contacts?.select === "function"
    );
}

function getFirstValue(values) {
    return Array.isArray(values)
        ? String(values[0] ?? "").trim()
        : "";
}

export function initializeCreateBooking({
    onCreated
} = {}) {
    const root = document.createElement("div");

    root.innerHTML = renderCreateBookingModal();

    document.body.appendChild(root);

    const backdrop = root.querySelector(
        "[data-create-booking-backdrop]"
    );

    const form = root.querySelector(
        "[data-create-booking-form]"
    );

    const nameInput = form.elements.name;
    const phoneInput = form.elements.phone;
    const placeInput = form.elements.place;

    const sessionContainer = root.querySelector(
        "[data-create-booking-session]"
    );

    const errorContainer = root.querySelector(
        "[data-create-booking-error]"
    );

    const submitButton = root.querySelector(
        "[data-create-booking-submit]"
    );

    const contactButton = root.querySelector(
        "[data-contact-picker]"
    );

    const customerSuggestions = initializeCustomerSuggestions({
        nameInput,
        phoneInput,
        placeInput,
        suggestionsContainer: root.querySelector(
            "[data-customer-suggestions]"
        )
    });

    let selectedSession = null;
    let selectedDate = null;
    let isSaving = false;
    let destroyed = false;

    contactButton.hidden = !isContactPickerSupported();

    function showError(message) {
        errorContainer.textContent = message;
        errorContainer.hidden = false;
    }

    function clearError() {
        errorContainer.textContent = "";
        errorContainer.hidden = true;
    }

    function open(session, date) {
        if (destroyed || !session || !date) {
            return;
        }

        selectedSession = session;
        selectedDate = date;

        form.reset();
        customerSuggestions.hide();
        clearError();

        sessionContainer.innerHTML = renderSelectedSession(
            session,
            date
        );

        backdrop.hidden = false;

        requestAnimationFrame(() => {
            nameInput.focus();
        });
    }

    function close() {
        if (isSaving) {
            return;
        }

        backdrop.hidden = true;
        customerSuggestions.hide();

        selectedSession = null;
        selectedDate = null;

        clearError();
    }

    async function handleContactPicker() {
        if (!isContactPickerSupported()) {
            return;
        }

        try {
            // Call select directly from the click handler to preserve user activation.
            const contactsPromise = navigator.contacts.select(
                ["name", "tel"],
                { multiple: false }
            );

            const contacts = await contactsPromise;
            const contact = contacts?.[0];

            if (!contact) {
                return;
            }

            const name = getFirstValue(contact.name);
            const phone = getFirstValue(contact.tel);

            if (name) {
                nameInput.value = name;
                nameInput.dispatchEvent(
                    new Event("input", { bubbles: true })
                );
            }

            if (phone) {
                phoneInput.value = phone;
                phoneInput.dispatchEvent(
                    new Event("input", { bubbles: true })
                );
            }

            if (!phone) {
                showError(
                    "The selected contact does not have a phone number."
                );
            } else {
                clearError();
            }
        } catch (error) {
            // Closing the native picker is not an application error.
            if (error.name !== "AbortError") {
                console.warn(
                    "[Bookings] Contact picker failed.",
                    error
                );

                showError(
                    "Unable to open contacts. Please enter the number manually."
                );
            }
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (isSaving || !selectedSession || !selectedDate) {
            return;
        }

        clearError();

        const customer = {
            name: nameInput.value.trim(),
            phone: phoneInput.value.trim(),
            place: placeInput.value.trim()
        };

        if (!customer.name || !customer.phone) {
            showError("Enter the customer's name and phone number.");
            return;
        }

        isSaving = true;
        submitButton.disabled = true;

        let result;

        try {
            result = await createStaffBooking({
                date: selectedDate,
                session: selectedSession,
                customer
            });
        } catch (error) {
            console.error(
                "[Bookings] Could not create booking.",
                error
            );

            showError(
                error.message || "Unable to create the booking. Please try again."
            );

            return;
        } finally {
            isSaving = false;
            submitButton.disabled = false;
        }

        customerSuggestions.saveCurrentCustomer();

        const createdDate = selectedDate;

        backdrop.hidden = true;
        customerSuggestions.hide();

        selectedSession = null;
        selectedDate = null;

        try {
            await onCreated?.({
                result,
                date: createdDate
            });
        } catch (error) {
            console.error(
                "[Bookings] Booking was created, but the view could not refresh.",
                error
            );
        }
    }

    function handleBackdropClick(event) {
        if (event.target === backdrop) {
            close();
        }
    }

    function handleCloseClick() {
        close();
    }

    function handleKeydown(event) {
        if (event.key === "Escape" && !backdrop.hidden) {
            close();
        }
    }

    form.addEventListener("submit", handleSubmit);

    contactButton.addEventListener(
        "click",
        handleContactPicker
    );

    backdrop.addEventListener(
        "click",
        handleBackdropClick
    );

    root.querySelectorAll("[data-create-booking-close]")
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

            customerSuggestions.destroy();

            form.removeEventListener("submit", handleSubmit);

            contactButton.removeEventListener(
                "click",
                handleContactPicker
            );

            backdrop.removeEventListener(
                "click",
                handleBackdropClick
            );

            document.removeEventListener(
                "keydown",
                handleKeydown
            );

            root.querySelectorAll("[data-create-booking-close]")
                .forEach(button => {
                    button.removeEventListener(
                        "click",
                        handleCloseClick
                    );
                });

            root.remove();
        }
    };
}

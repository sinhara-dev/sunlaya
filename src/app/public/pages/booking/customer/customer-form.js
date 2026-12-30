
const CUSTOMER_DETAILS_KEY = "sunlaya_customer_details";

export function getSavedCustomerDetails() {
    try {
        const saved = localStorage.getItem(CUSTOMER_DETAILS_KEY);

        if (!saved) {
            return {
                name: "",
                phone: "",
                place: ""
            };
        }

        const details = JSON.parse(saved);

        return {
            name: typeof details.name === "string" ? details.name : "",
            phone: typeof details.phone === "string" ? details.phone : "",
            place: typeof details.place === "string" ? details.place : ""
        };
    } catch (error) {
        console.error("Failed to read customer details:", error);

        return {
            name: "",
            phone: "",
            place: ""
        };
    }
}

export function saveCustomerDetails(details) {
    try {
        localStorage.setItem(
            CUSTOMER_DETAILS_KEY,
            JSON.stringify(details)
        );
    } catch (error) {
        // Booking should not fail just because localStorage is unavailable.
        console.error("Failed to save customer details:", error);
    }
}

export function renderCustomerForm() {
    const details = getSavedCustomerDetails();

    return `
        <form id="customer-booking-form" novalidate>

            <div class="customer-form-field">
                <label for="customer-name" data-i18n="fullName">Your name</label>

                <input
                    type="text"
                    id="customer-name"
                    name="name"
                    value="${escapeAttribute(details.name)}"
                    placeholder="Enter your name"
                    autocomplete="name"
                    maxlength="100"
                    required
                >

                <span class="customer-field-error"
                      data-error-for="name"></span>
            </div>

            <div class="customer-form-field">
                <label for="customer-phone" data-i18n="mobileNumber">Phone number</label>

                <input
                    type="tel"
                    id="customer-phone"
                    name="phone"
                    value="${escapeAttribute(details.phone)}"
                    placeholder="10-digit mobile number"
                    inputmode="numeric"
                    autocomplete="tel-national"
                    maxlength="10"
                    required
                >

                <span class="customer-field-hint" data-i18n="mobileHint">
                    Enter your 10-digit mobile number without country code.
                </span>

                <span class="customer-field-error"
                      data-error-for="phone"></span>
            </div>

            <div class="customer-form-field">
                <label for="customer-place" data-i18n="place">Place</label>

                <input
                    type="text"
                    id="customer-place"
                    name="place"
                    value="${escapeAttribute(details.place)}"
                    placeholder="Enter your place"
                    autocomplete="address-level2"
                    maxlength="150"
                    required
                >

                <span class="customer-field-error"
                      data-error-for="place"></span>
            </div>

            <div class="customer-form-error"
                 id="customer-form-error"
                 role="alert"
                 hidden></div>

            <button
                type="submit"
                class="customer-submit-button"
                id="customer-submit-button"
            >
                <span class="customer-submit-label">Book Session</span>

                <span class="customer-submit-skeleton" aria-hidden="true">
                    <span></span>
                    <span></span>
                </span>
            </button>

        </form>
    `;
}

function escapeAttribute(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

export function validateCustomerDetails(details) {
    const errors = {};

    if (!details.name) {
        errors.name = "Please enter your name.";
    }

    if (!/^[0-9]{10}$/.test(details.phone)) {
        errors.phone = "Enter a valid 10-digit phone number.";
    }

    if (!details.place) {
        errors.place = "Please enter your place.";
    }

    return errors;
}

export function setCustomerFormLoading(form, loading) {
    const button = form.querySelector("#customer-submit-button");

    if (!button) {
        return;
    }

    button.disabled = loading;
    button.classList.toggle("is-loading", loading);
    button.setAttribute("aria-busy", String(loading));
}

export function getCustomerFormDetails(form) {
    return {
        name: form.elements.name.value.trim(),
        phone: form.elements.phone.value.replace(/[\s-]/g, ""),
        place: form.elements.place.value.trim()
    };
}

export function showCustomerFormErrors(form, errors) {
    form.querySelectorAll("[data-error-for]").forEach(element => {
        element.textContent = "";
    });

    form.querySelectorAll(".customer-form-field input").forEach(input => {
        input.classList.remove("has-error");
        input.removeAttribute("aria-invalid");
    });

    Object.entries(errors).forEach(([field, message]) => {
        const input = form.elements[field];
        const error = form.querySelector(
            `[data-error-for="${field}"]`
        );

        if (input) {
            input.classList.add("has-error");
            input.setAttribute("aria-invalid", "true");
        }

        if (error) {
            error.textContent = message;
        }
    });
}

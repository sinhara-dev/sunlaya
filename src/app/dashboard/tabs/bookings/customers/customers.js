import {
    getStaffCustomers,
    saveStaffCustomer,
    mergeStaffCustomersFromBookings
} from "./customers-storage.js";

const MAX_SUGGESTIONS = 5;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

function normalizeText(value) {
    return String(value ?? "").trim().toLowerCase();
}

function normalizePhone(value) {
    return String(value ?? "").replace(/\D/g, "");
}

function renderSuggestion(customer, index) {
    return `
        <button
            type="button"
            class="booking-customer-suggestion"
            data-customer-index="${index}"
            role="option"
        >
            <span class="booking-customer-suggestion-main">
                <span class="booking-customer-suggestion-name">
                    ${escapeHTML(customer.name)}
                </span>
                <span class="booking-customer-suggestion-phone">
                    ${escapeHTML(customer.phone)}
                </span>
            </span>

            <span class="booking-customer-suggestion-place">
                ${escapeHTML(customer.place || "Place not provided")}
            </span>
        </button>
    `;
}

export function initializeCustomerSuggestions({
    nameInput,
    phoneInput,
    placeInput,
    suggestionsContainer,
    onSelect
}) {
    if (
        !nameInput ||
        !phoneInput ||
        !placeInput ||
        !suggestionsContainer
    ) {
        throw new Error(
            "Customer suggestions require name, phone, place and suggestions elements."
        );
    }

    let customers = getStaffCustomers();
    let visibleCustomers = [];

    suggestionsContainer.hidden = true;
    suggestionsContainer.setAttribute("role", "listbox");

    function hideSuggestions() {
        visibleCustomers = [];
        suggestionsContainer.innerHTML = "";
        suggestionsContainer.hidden = true;
    }

    function renderSuggestions() {
        const query = normalizeText(nameInput.value);
        const phoneQuery = normalizePhone(nameInput.value);

        if (!query) {
            hideSuggestions();
            return;
        }

        visibleCustomers = customers
            .filter(customer => {
                const nameMatches = normalizeText(
                    customer.name
                ).includes(query);

                const phoneMatches = phoneQuery &&
                    normalizePhone(customer.phone).includes(phoneQuery);

                return nameMatches || phoneMatches;
            })
            .slice(0, MAX_SUGGESTIONS);

        if (!visibleCustomers.length) {
            hideSuggestions();
            return;
        }

        suggestionsContainer.innerHTML = visibleCustomers
            .map(renderSuggestion)
            .join("");

        suggestionsContainer.hidden = false;
    }

    function selectCustomer(customer) {
        nameInput.value = customer.name;
        phoneInput.value = customer.phone;
        placeInput.value = customer.place;

        hideSuggestions();

        nameInput.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        phoneInput.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        placeInput.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        onSelect?.(customer);
    }

    function handleSuggestionClick(event) {
        const button = event.target.closest(
            "[data-customer-index]"
        );

        if (!button || !suggestionsContainer.contains(button)) {
            return;
        }

        const index = Number(button.dataset.customerIndex);
        const customer = visibleCustomers[index];

        if (customer) {
            selectCustomer(customer);
        }
    }

    function handleOutsideClick(event) {
        if (
            event.target === nameInput ||
            suggestionsContainer.contains(event.target)
        ) {
            return;
        }

        hideSuggestions();
    }

    function refreshCustomers() {
        customers = getStaffCustomers();
        renderSuggestions();
    }

    function setBookings(bookings) {
        mergeStaffCustomersFromBookings(bookings);
        refreshCustomers();
    }

    function saveCurrentCustomer() {
        const saved = saveStaffCustomer({
            name: nameInput.value,
            phone: phoneInput.value,
            place: placeInput.value
        });

        if (saved) {
            refreshCustomers();
        }

        return saved;
    }

    nameInput.addEventListener("input", renderSuggestions);

    suggestionsContainer.addEventListener(
        "click",
        handleSuggestionClick
    );

    document.addEventListener(
        "click",
        handleOutsideClick
    );

    return {
        setBookings,
        saveCurrentCustomer,
        refresh: refreshCustomers,
        hide: hideSuggestions,

        destroy() {
            nameInput.removeEventListener(
                "input",
                renderSuggestions
            );

            suggestionsContainer.removeEventListener(
                "click",
                handleSuggestionClick
            );

            document.removeEventListener(
                "click",
                handleOutsideClick
            );

            hideSuggestions();
        }
    };
}
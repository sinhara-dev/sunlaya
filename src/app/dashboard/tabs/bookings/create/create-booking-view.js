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

function formatTime(time) {
    if (!time || !/^\d{2}:\d{2}$/.test(time)) {
        return "";
    }

    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();

    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    });
}

function formatDate(date) {
    return new Date(`${date}T12:00:00`).toLocaleDateString(
        "en-IN",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}

export function renderCreateBookingModal() {
    return `
        <div
            class="create-booking-backdrop"
            data-create-booking-backdrop
            hidden
        >
            <section
                class="create-booking-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-booking-title"
            >
                <header class="create-booking-header">
                    <div>
                        <h2 id="create-booking-title">
                            Create booking
                        </h2>

                        <p>
                            Enter the customer's details.
                        </p>
                    </div>

                    <button
                        type="button"
                        class="create-booking-close"
                        data-create-booking-close
                        aria-label="Close"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            width="20"
                            height="20"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                        >
                            <path d="M18 6 6 18M6 6l12 12"/>
                        </svg>
                    </button>
                </header>

                <div
                    class="create-booking-session"
                    data-create-booking-session
                ></div>

                <form data-create-booking-form>
                    <div class="create-booking-fields">
                        <label class="create-booking-field">
                            <span>Customer name</span>

                            <div class="create-booking-input-wrap">
                                <input
                                    type="text"
                                    name="name"
                                    autocomplete="name"
                                    placeholder="Enter customer name"
                                    required
                                    maxlength="100"
                                />
                            </div>

                            <div
                                class="booking-customer-suggestions"
                                data-customer-suggestions
                                hidden
                            ></div>
                        </label>

                        <label class="create-booking-field">
                            <span>Phone number</span>

                            <div class="create-booking-phone-wrap">
                                <input
                                    type="tel"
                                    name="phone"
                                    autocomplete="tel"
                                    placeholder="Enter phone number"
                                    required
                                    maxlength="20"
                                />

                                <button
                                    type="button"
                                    class="create-booking-contact-button"
                                    data-contact-picker
                                    aria-label="Select from contacts"
                                    title="Select from contacts"
                                    hidden
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        width="19"
                                        height="19"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.8"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    >
                                        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                                        <circle cx="10" cy="7" r="4"/>
                                        <path d="M20 8v6M17 11h6"/>
                                    </svg>
                                </button>
                            </div>
                        </label>

                        <label class="create-booking-field">
                            <span>Place</span>

                            <input
                                type="text"
                                name="place"
                                autocomplete="address-level2"
                                placeholder="Enter place"
                                maxlength="150"
                            />
                        </label>
                    </div>

                    <p
                        class="create-booking-error"
                        data-create-booking-error
                        role="alert"
                        hidden
                    ></p>

                    <footer class="create-booking-actions">
                        <button
                            type="button"
                            class="create-booking-cancel"
                            data-create-booking-close
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            class="create-booking-submit"
                            data-create-booking-submit
                        >
                            Create booking
                        </button>
                    </footer>
                </form>
            </section>
        </div>
    `;
}

export function renderSelectedSession(session, date) {
    return `
        <div class="create-booking-session-details">
            <div>
                <span class="create-booking-session-label">
                    Selected session
                </span>

                <strong>
                    ${escapeHTML(
                        session.name ??
                        session.sessionName ??
                        "Training session"
                    )}
                </strong>

                <span>
                    ${escapeHTML(formatDate(date))}
                </span>
            </div>

            <div class="create-booking-session-meta">
                <span>
                    ${escapeHTML(formatTime(session.startTime))}
                    –
                    ${escapeHTML(formatTime(session.endTime))}
                </span>

                <span>
                    ${escapeHTML(session.trainerName ?? "Trainer")}
                </span>
            </div>
        </div>
    `;
}

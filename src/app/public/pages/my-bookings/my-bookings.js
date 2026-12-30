
import {
    getBookedSession
} from "../../../../domain/booking/booking-service.js";

import {
    getTrainerById
} from "../../../../domain/trainer/trainer-service.js";

const MY_BOOKINGS_KEY = "sunlaya_my_bookings";

const ICONS = {
    calendar: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2"/>
            <path d="M16 3v4M8 3v4M3 10h18"/>
        </svg>
    `,
    clock: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 7v5l3 2"/>
        </svg>
    `,
    user: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4"/>
            <path d="M4 21a8 8 0 0 1 16 0"/>
        </svg>
    `,
    phone: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22 16.9v3a2 2 0 0 1-2.2 2
                19.8 19.8 0 0 1-8.6-3.1
                19.4 19.4 0 0 1-6-6
                19.8 19.8 0 0 1-3.1-8.6
                A2 2 0 0 1 4.1 2h3
                a2 2 0 0 1 2 1.7
                c.1 1 .4 2 .7 2.9
                a2 2 0 0 1-.5 2.1L8 8
                a16 16 0 0 0 6 6l1.3-1.3
                a2 2 0 0 1 2.1-.5
                c.9.3 1.9.6 2.9.7
                a2 2 0 0 1 1.7 2z"/>
        </svg>
    `,
    mapPin: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/>
            <circle cx="12" cy="10" r="2.5"/>
        </svg>
    `,
    trainer: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4"/>
            <path d="M5 21v-2a7 7 0 0 1 14 0v2"/>
            <path d="m9 14 3 3 3-3"/>
        </svg>
    `
};

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatDate(date) {
    if (!date) return "Date unavailable";

    const parsedDate = new Date(`${date}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Date unavailable";
    }

    return new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(parsedDate);
}

function formatPrice(price) {
    const amount = Number(price);

    if (!Number.isFinite(amount)) {
        return "Price unavailable";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(amount);
}

function readLocalBookings() {
    try {
        const storedBookings = localStorage.getItem(MY_BOOKINGS_KEY);

        if (!storedBookings) return [];

        const bookings = JSON.parse(storedBookings);

        if (!Array.isArray(bookings)) return [];

        return bookings.filter(booking =>
            booking &&
            typeof booking.bookingId === "string" &&
            typeof booking.date === "string" &&
            typeof booking.sessionId === "string"
        );
    } catch (error) {
        console.error("Unable to read saved bookings:", error);
        return [];
    }
}

function renderEmptyState() {
    return `
        <div class="my-bookings-empty">
            <h2>No bookings yet</h2>

            <p>
                Your appointments will appear here once
                you make a booking.
            </p>

            <a href="/booking" class="button button-primary">
                Book a session
            </a>
        </div>
    `;
}

function renderDetail(icon, value, className = "") {
    return `
        <div class="my-booking-detail ${className}">
            ${ICONS[icon]}

            <span>${escapeHTML(value || "—")}</span>
        </div>
    `;
}

function renderSkeletonDetail(icon) {
    return `
        <div class="my-booking-detail">
            ${ICONS[icon]}
            <span class="my-booking-skeleton"></span>
        </div>
    `;
}

function renderBookingCard(booking) {
    const status = booking.status;

    const statusDetails = {
        CONFIRMED: {
            label: "Confirmed",
            className: "confirmed"
        },
        CANCELLED: {
            label: "Cancelled",
            className: "cancelled"
        },
        UNVERIFIED: {
            label: "Unable to verify",
            className: "unverified"
        },
        LOADING: {
            label: "",
            className: "loading"
        }
    };

    const statusInfo = statusDetails[status] ?? statusDetails.UNVERIFIED;

    const statusMarkup = status === "LOADING"
        ? `<span class="my-booking-status-skeleton"></span>`
        : `
            <span class="my-booking-status ${statusInfo.className}">
                ${statusInfo.label}
            </span>
        `;

    const trainerMarkup = booking.trainerLoading
        ? renderSkeletonDetail("trainer")
        : renderDetail("trainer", booking.trainerName || "Trainer unavailable");

    const canCancel = status === "CONFIRMED";

    return `
        <article
            class="my-booking-card"
            data-booking-id="${escapeHTML(booking.bookingId)}"
        >
            <div class="my-booking-card-header">
                <h2>
                    ${escapeHTML(booking.sessionName || "Training session")}
                </h2>

                ${statusMarkup}
            </div>

            <div class="my-booking-details">
                ${renderDetail("calendar", formatDate(booking.date))}
                ${renderDetail("clock",
                    `${booking.startTime || "—"} – ${booking.endTime || "—"}`
                )}
                ${trainerMarkup}
                ${renderDetail("user", booking.customerName)}
                ${renderDetail("phone", booking.customerPhone)}
                ${renderDetail("mapPin", booking.place)}
            </div>

            <div class="my-booking-actions">
                <div class="my-booking-price">
                    <span>Session price</span>
                    <strong>${escapeHTML(formatPrice(booking.price))}</strong>
                </div>

                ${canCancel ? `
                    <button
                        type="button"
                        class="my-booking-cancel-button"
                        data-action="cancel-booking"
                        data-booking-id="${escapeHTML(booking.bookingId)}"
                    >
                        Cancel booking
                    </button>
                ` : ""}
            </div>

        </article>
    `;
}

function renderBookings(container, bookings) {
    if (!bookings.length) {
        container.innerHTML = renderEmptyState();
        return;
    }

    container.innerHTML = `
        <div class="my-bookings-list">
            ${bookings.map(renderBookingCard).join("")}
        </div>
    `;
}

function renderConfirmationOverlay() {
    return `
        <div
            class="booking-cancel-overlay"
            id="booking-cancel-overlay"
            hidden
        >
            <div
                class="booking-cancel-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="booking-cancel-title"
            >
                <span class="my-bookings-eyebrow">
                    CANCEL APPOINTMENT
                </span>

                <h2 id="booking-cancel-title">
                    Cancel this booking?
                </h2>

                <p>
                    Are you sure you want to cancel this appointment?
                    This action cannot be undone.
                </p>

                <div class="booking-cancel-actions">
                    <button
                        type="button"
                        class="button button-outline"
                        data-action="close-cancel-dialog"
                    >
                        Keep booking
                    </button>

                    <button
                        type="button"
                        class="button button-primary"
                        data-action="confirm-cancel"
                        disabled
                    >
                        Confirm cancellation
                    </button>
                </div>
            </div>
        </div>
    `;
}

export function renderMyBookings() {
    return `
        <main class="my-bookings-page" id="my-bookings-page">
            <section class="my-bookings-intro">
                <span class="my-bookings-eyebrow">
                    SUNLAYA · APPOINTMENTS
                </span>

                <h1>My Bookings</h1>

                <p>
                    View and manage your training appointments.
                </p>
            </section>

            <section class="my-bookings-content">
                <div
                    id="my-bookings-list"
                    aria-live="polite"
                ></div>
            </section>

            ${renderConfirmationOverlay()}
        </main>
    `;
}

export function initializeMyBookings(container) {
    const page = container.querySelector("#my-bookings-page");

    if (!page) {
        throw new Error("My Bookings page was not found.");
    }

    const listContainer = page.querySelector("#my-bookings-list");
    const overlay = page.querySelector("#booking-cancel-overlay");

    let bookings = [];
    let selectedBooking = null;
    let destroyed = false;

    function closeCancelDialog() {
        overlay.hidden = true;
        selectedBooking = null;
    }

    function openCancelDialog(bookingId) {
        selectedBooking = bookings.find(
            booking => booking.bookingId === bookingId
        );

        if (!selectedBooking || selectedBooking.status !== "CONFIRMED") {
            return;
        }

        overlay.hidden = false;

        overlay.querySelector(
            "[data-action='close-cancel-dialog']"
        ).focus();
    }

    async function loadBookingDetails() {
        const results = await Promise.all(
            bookings.map(async booking => {
                const [occupancyResult, trainerResult] = await Promise.allSettled([
                    getBookedSession(booking.date, booking.sessionId),
                    getTrainerById(booking.trainerId)
                ]);

                if (destroyed) return null;

                let status = "UNVERIFIED";
                let trainerName = null;

                if (occupancyResult.status === "fulfilled") {
                    const occupancy = occupancyResult.value;

                    if (
                        occupancy &&
                        occupancy.bookingId === booking.bookingId
                    ) {
                        const occupancyStatus = occupancy.status ?? "CONFIRMED";

                        if (["CONFIRMED", "CANCELLED"].includes(occupancyStatus)) {
                            status = occupancyStatus;
                        }
                    }
                } else {
                    console.error(
                        "Unable to verify booking status:",
                        booking.bookingId,
                        occupancyResult.reason
                    );
                }

                if (trainerResult.status === "fulfilled") {
                    trainerName = trainerResult.value?.name ?? null;
                } else {
                    console.error(
                        "Unable to load trainer:",
                        booking.trainerId,
                        trainerResult.reason
                    );
                }

                return {
                    ...booking,
                    status,
                    trainerName,
                    trainerLoading: false
                };
            })
        );

        if (destroyed) return;

        bookings = results.filter(Boolean);
        renderBookings(listContainer, bookings);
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

    // Render immediately from localStorage.
    bookings = readLocalBookings().map(booking => ({
        ...booking,
        status: "LOADING",
        trainerLoading: true
    }));

    renderBookings(listContainer, bookings);

    // Fetch status and trainer details in the background.
    loadBookingDetails();

    return function cleanupMyBookings() {
        destroyed = true;

        page.removeEventListener("click", handleClick);
        overlay.removeEventListener("click", handleOverlayClick);
        document.removeEventListener("keydown", handleKeydown);
    };
}

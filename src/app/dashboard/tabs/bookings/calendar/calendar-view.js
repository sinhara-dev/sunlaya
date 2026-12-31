function formatDateParts(date) {
    const parsed = new Date(`${date}T12:00:00`);

    return {
        weekday: new Intl.DateTimeFormat("en", {
            weekday: "short"
        }).format(parsed),

        day: new Intl.DateTimeFormat("en", {
            day: "2-digit"
        }).format(parsed),

        month: new Intl.DateTimeFormat("en", {
            month: "short"
        }).format(parsed)
    };
}

export function renderCalendarView(dates, selectedDate) {
    return `
        <section class="booking-calendar">
            <div class="booking-calendar-header">
                <div>
                    <h2 class="booking-section-title">Select a date</h2>
                    <p class="booking-section-description">
                        Choose a date to view its sessions.
                    </p>
                </div>
            </div>

            <div
                class="booking-calendar-track"
                aria-label="Available booking dates"
            >
                <div class="booking-calendar-dates">
                    ${dates.map(date => {
        const parts = formatDateParts(date);
        const selected = date === selectedDate;

        return `
                            <button
                                type="button"
                                class="booking-date ${selected ? "is-selected" : ""}"
                                data-date="${date}"
                                aria-pressed="${selected}"
                                aria-label="${parts.weekday}, ${parts.month} ${parts.day}"
                            >
                                <span class="booking-date-weekday">
                                    ${parts.weekday}
                                </span>

                                <span class="booking-date-day">
                                    ${parts.day}
                                </span>

                                <span class="booking-date-month">
                                    ${parts.month}
                                </span>
                            </button>
                        `;
    }).join("")}
                </div>
            </div>
        </section>
    `;
}

export function updateCalendarSelection(container, selectedDate) {
    const buttons = container.querySelectorAll(".booking-date");

    buttons.forEach(button => {
        const selected = button.dataset.date === selectedDate;

        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
    });
}

export function centerCalendarDate(
    container,
    date,
    behavior = "smooth"
) {
    const track = container.querySelector(".booking-calendar-track");
    const selectedButton = Array.from(
        container.querySelectorAll(".booking-date")
    ).find(button => button.dataset.date === date);

    if (!track || !selectedButton) {
        return;
    }

    const trackRect = track.getBoundingClientRect();
    const buttonRect = selectedButton.getBoundingClientRect();

    // Calculate the selected button's position relative to the scroll track.
    const buttonCenter =
        buttonRect.left -
        trackRect.left +
        track.scrollLeft +
        buttonRect.width / 2;

    const desiredScrollLeft =
        buttonCenter - track.clientWidth / 2;

    const maximumScrollLeft =
        track.scrollWidth - track.clientWidth;

    const targetScrollLeft = Math.max(
        0,
        Math.min(desiredScrollLeft, maximumScrollLeft)
    );

    const scrollBehavior =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : behavior;

    track.scrollTo({
        left: targetScrollLeft,
        behavior: scrollBehavior
    });
}

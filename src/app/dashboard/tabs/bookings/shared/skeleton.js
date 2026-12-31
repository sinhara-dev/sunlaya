
function normalizeCount(count, maximum = 20) {
    return Math.max(1, Math.min(maximum, Math.floor(count) || 1));
}

export function renderCalendarSkeleton(count = 7) {
    count = normalizeCount(count, 14);

    return `
        <div class="booking-calendar-skeleton" aria-hidden="true">
            ${Array.from({ length: count }, () => `
                <div class="booking-date-skeleton">
                    <span class="skeleton-shimmer"></span>
                    <span class="skeleton-shimmer"></span>
                    <span class="skeleton-shimmer"></span>
                </div>
            `).join("")}
        </div>
    `;
}

export function renderSessionSkeletons(count = 3) {
    count = normalizeCount(count, 10);

    return `
        <div class="booking-session-skeletons" aria-hidden="true">
            ${Array.from({ length: count }, () => `
                <div class="booking-session-skeleton">
                    <div class="skeleton-session-header">
                        <span class="skeleton-shimmer"></span>
                        <span class="skeleton-shimmer"></span>
                    </div>

                    <div class="skeleton-session-details">
                        <span class="skeleton-shimmer"></span>
                        <span class="skeleton-shimmer"></span>
                        <span class="skeleton-shimmer"></span>
                        <span class="skeleton-shimmer"></span>
                    </div>
                </div>
            `).join("")}
        </div>
    `;
}

export function renderModalSkeleton(rows = 3) {
    rows = normalizeCount(rows, 8);

    return `
        <div class="booking-modal-skeleton" aria-hidden="true">
            ${Array.from({ length: rows }, (_, index) => `
                <div class="booking-modal-skeleton-row">
                    <span class="skeleton-shimmer"></span>
                    ${index % 2 === 0
                        ? '<span class="skeleton-shimmer"></span>'
                        : ''
                    }
                </div>
            `).join("")}
        </div>
    `;
}

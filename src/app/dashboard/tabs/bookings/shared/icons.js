
const ICONS = {
    calendar: `
        <rect x="3" y="5" width="18" height="16" rx="2"/>
        <path d="M16 3v4M8 3v4M3 11h18"/>
    `,

    clock: `
        <circle cx="12" cy="12" r="9"/>
        <path d="M12 7v5l3 2"/>
    `,

    user: `
        <circle cx="12" cy="8" r="4"/>
        <path d="M5 21v-2a7 7 0 0 1 14 0v2"/>
    `,

    phone: `
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2
        19.79 19.79 0 0 1-8.63-3.07
        19.5 19.5 0 0 1-6-6
        19.79 19.79 0 0 1-3.07-8.67
        A2 2 0 0 1 4.11 2h3
        a2 2 0 0 1 2 1.72
        c.12.96.36 1.9.7 2.8
        a2 2 0 0 1-.45 2.11L8.09 9.91
        a16 16 0 0 0 6 6l1.27-1.27
        a2 2 0 0 1 2.11-.45
        c.9.34 1.84.58 2.8.7
        A2 2 0 0 1 22 16.92z"/>
    `,

    "map-pin": `
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10
        a8 8 0 1 1 16 0z"/>
        <circle cx="12" cy="10" r="2.5"/>
    `,

    users: `
        <path d="M16 21v-2a4 4 0 0 0-4-4H8
        a4 4 0 0 0-4 4v2"/>
        <circle cx="10" cy="7" r="4"/>
        <path d="M20 21v-2a4 4 0 0 0-3-3.87
        M16 3.13a4 4 0 0 1 0 7.75"/>
    `,

    tag: `
        <path d="M20.59 13.41 11 3.83
        A2 2 0 0 0 9.59 3H4a1 1 0 0 0-1 1v5.59
        A2 2 0 0 0 3.59 11l9.58 9.59
        a2 2 0 0 0 2.83 0l4.59-4.59
        a2 2 0 0 0 0-2.59z"/>
        <circle cx="7.5" cy="7.5" r=".5"/>
    `,

    check: `
        <path d="m5 12 4 4L19 6"/>
    `,

    close: `
        <path d="m18 6-12 12M6 6l12 12"/>
    `,

    edit: `
        <path d="M12 20h9"/>
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4z"/>
    `,

    refresh: `
        <path d="M20 7v5h-5"/>
        <path d="M4 17v-5h5"/>
        <path d="M5.64 9a7 7 0 0 1 11.55-2.6L20 12"/>
        <path d="M4 12l2.81 5.6A7 7 0 0 0 18.36 15"/>
    `,

    plus: `
        <path d="M12 5v14M5 12h14"/>
    `,

    "chevron-left": `
        <path d="m15 18-6-6 6-6"/>
    `,

    "chevron-right": `
        <path d="m9 18 6-6-6-6"/>
    `,

    search: `
        <circle cx="11" cy="11" r="8"/>
        <path d="m21 21-4.35-4.35"/>
    `,

    alert: `
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94
        a2 2 0 0 0 1.71-3L13.71 3.86
        a2 2 0 0 0-3.42 0z"/>
        <path d="M12 9v4M12 17h.01"/>
    `
};

export function renderIcon(name, className = "") {
    const paths = ICONS[name];

    if (!paths) {
        console.warn(`Unknown booking icon: ${name}`);
        return "";
    }

    const safeClassName = className.replace(/[^a-zA-Z0-9 _-]/g, "");

    return `
        <svg
            class="booking-icon ${safeClassName}"
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            ${paths}
        </svg>
    `;
}

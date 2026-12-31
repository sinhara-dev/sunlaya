export const BOOKING_WINDOW_DAYS = 35;

export function getDateOffsetString(dateString, offset) {
    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() + offset);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

export function getMonthKey(year, month) {
    return year * 12 + month;
}

export function getDateLabel(dateString) {
    if (!dateString) {
        return "Choose a date";
    }

    const [year, month, day] = dateString.split("-").map(Number);

    return new Intl.DateTimeFormat("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date(year, month - 1, day));
}

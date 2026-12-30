
const MY_BOOKINGS_KEY = "sunlaya_my_bookings";

export function readLocalBookings() {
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

export function saveLocalBookings(bookings) {
    try {
        localStorage.setItem(
            MY_BOOKINGS_KEY,
            JSON.stringify(bookings)
        );

        return true;
    } catch (error) {
        console.error("Unable to save bookings:", error);
        return false;
    }
}

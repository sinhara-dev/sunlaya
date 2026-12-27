import {
    collection,
    getDocs,
    query,
    where
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../../foundation/firebase/firebase.js";

function getBookingsCollection() {
    return collection(db, "bookings");
}

export async function fetchBookingsForDate(date) {
    const bookingsQuery = query(
        getBookingsCollection(),
        where("date", "==", date)
    );

    const snapshot = await getDocs(bookingsQuery);

    return snapshot.docs.map(document => ({
        id: document.id,
        ...document.data()
    }));
}

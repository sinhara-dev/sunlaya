
import {
    collection,
    getDocs,
    orderBy,
    query
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../../foundation/firebase/firebase.js";

function getBookedSessionsCollection(date) {
    return collection(db, "bookedSessions", date, "sessions");
}

export async function fetchBookedSessionsForDate(date) {
    const bookedSessionsQuery = query(
        getBookedSessionsCollection(date),
        orderBy("startTime", "asc")
    );

    const snapshot = await getDocs(bookedSessionsQuery);

    return snapshot.docs.map(document => ({
        id: document.id,
        ...document.data()
    }));
}

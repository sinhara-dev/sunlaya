
import {
    collection,
    doc,
    getDoc,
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
        ...document.data(),
        // Existing occupancy documents without status are confirmed.
        status: document.data().status ?? "CONFIRMED"
    }));
}

export async function fetchBookedSession(date, sessionId) {
    const occupancyRef = doc(
        db,
        "bookedSessions",
        date,
        "sessions",
        sessionId
    );

    const snapshot = await getDoc(occupancyRef);

    if (!snapshot.exists()) {
        return null;
    }

    const data = snapshot.data();

    return {
        id: snapshot.id,
        ...data,
        status: data.status ?? "CONFIRMED"
    };
}

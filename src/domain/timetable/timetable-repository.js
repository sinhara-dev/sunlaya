
import {
    collection,
    doc,
    getDocs,
    query,
    where,
    orderBy,
    serverTimestamp,
    runTransaction
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../../foundation/firebase/firebase.js";

import {
    getCachedData,
    incrementCacheVersion
} from "../../foundation/cache/cache-service.js";

const WEEKDAYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday"
];

function getSessionsCollection(weekday) {
    return collection(db, "timetable", weekday, "sessions");
}

async function fetchWeeklyTimetable() {
    const results = await Promise.all(
        WEEKDAYS.map(async weekday => {
            const sessionsQuery = query(
                getSessionsCollection(weekday),
                where("status", "==", "ACTIVE"),
                orderBy("startTime", "asc")
            );

            const snapshot = await getDocs(sessionsQuery);

            return [
                weekday,
                snapshot.docs.map(document => ({
                    id: document.id,
                    ...document.data()
                }))
            ];
        })
    );

    return Object.fromEntries(results);
}

export async function getWeeklyTimetable() {
    return getCachedData("timetable", fetchWeeklyTimetable);
}

export async function getSessions(weekday) {
    const timetable = await getWeeklyTimetable();

    return timetable[weekday] ?? [];
}

export async function createSession(weekday, sessionData) {
    const sessionRef = doc(getSessionsCollection(weekday));

    await runTransaction(db, async transaction => {
        await incrementCacheVersion(transaction, "timetable");

        transaction.set(sessionRef, {
            ...sessionData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            status: "ACTIVE",
            deletedAt: null
        });
    });

    return sessionRef.id;
}

export async function updateSession(weekday, sessionId, sessionData) {
    const sessionRef = doc(
        db,
        "timetable",
        weekday,
        "sessions",
        sessionId
    );

    await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(sessionRef);

        if (!snapshot.exists()) {
            throw new Error("Session not found.");
        }

        if (snapshot.data().status !== "ACTIVE") {
            throw new Error("This session is no longer active.");
        }

        await incrementCacheVersion(transaction, "timetable");

        transaction.update(sessionRef, {
            ...sessionData,
            updatedAt: serverTimestamp()
        });
    });
}

export async function softDeleteSession(weekday, sessionId, updatedBy) {
    const sessionRef = doc(
        db,
        "timetable",
        weekday,
        "sessions",
        sessionId
    );

    await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(sessionRef);

        if (!snapshot.exists()) {
            throw new Error("Session not found.");
        }

        if (snapshot.data().status !== "ACTIVE") {
            throw new Error("This session is already deleted.");
        }

        await incrementCacheVersion(transaction, "timetable");

        transaction.update(sessionRef, {
            status: "DELETED",
            deletedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy
        });
    });
}

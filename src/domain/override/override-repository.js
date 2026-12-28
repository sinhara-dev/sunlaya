
import {
    collection,
    doc,
    getDocs,
    getDoc,
    query,
    where,
    orderBy,
    runTransaction,
    serverTimestamp,
    writeBatch,
    increment
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../../foundation/firebase/firebase.js";

import {
    getCachedData,
    incrementCacheVersion
} from "../../foundation/cache/cache-service.js";


/* -------------------------------------------------------------------------- */
/* References                                                                 */
/* -------------------------------------------------------------------------- */

function getOverridesCollection() {
    return collection(db, "override");
}

function getOverrideRef(date) {
    return doc(db, "override", date);
}

function getSessionsCollection(date) {
    return collection(
        db,
        "override",
        date,
        "sessions"
    );
}

function getSessionRef(date, sessionId) {
    return doc(
        db,
        "override",
        date,
        "sessions",
        sessionId
    );
}


/* -------------------------------------------------------------------------- */
/* Read operations                                                            */
/* -------------------------------------------------------------------------- */

function getTodayDateString() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

async function fetchUpcomingOverrides() {
    const today = getTodayDateString();

    const overridesQuery = query(
        getOverridesCollection(),
        where("date", ">=", today),
        orderBy("date", "asc")
    );

    const snapshot = await getDocs(overridesQuery);

    return Promise.all(
        snapshot.docs.map(async document => {
            const date = document.id;

            const sessionsQuery = query(
                getSessionsCollection(date),
                where("status", "==", "ACTIVE"),
                orderBy("startTime", "asc")
            );

            const sessionsSnapshot = await getDocs(sessionsQuery);

            return {
                ...document.data(),
                date,
                sessions: sessionsSnapshot.docs.map(sessionDocument => ({
                    id: sessionDocument.id,
                    ...sessionDocument.data()
                }))
            };
        })
    );
}

export async function getUpcomingOverrides() {
    return getCachedData(
        "override",
        fetchUpcomingOverrides
    );
}


/* -------------------------------------------------------------------------- */
/* Create override session                                                   */
/* -------------------------------------------------------------------------- */

export async function createSession(date, sessionData, createdBy) {
    const overrideRef = getOverrideRef(date);
    const sessionRef = doc(getSessionsCollection(date));

    await runTransaction(db, async transaction => {
        const overrideSnapshot = await transaction.get(overrideRef);

        if (
            overrideSnapshot.exists() &&
            overrideSnapshot.data().type === "CLOSED"
        ) {
            throw new Error(
                "This date is closed. Reopen it before adding sessions."
            );
        }

        // Read and increment the cache version before performing writes.
        await incrementCacheVersion(transaction, "override");

        if (!overrideSnapshot.exists()) {
            transaction.set(overrideRef, {
                date,
                type: "CUSTOM",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                createdBy
            });
        } else {
            transaction.update(overrideRef, {
                updatedAt: serverTimestamp()
            });
        }

        transaction.set(sessionRef, {
            ...sessionData,
            status: "ACTIVE",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            deletedAt: null,
            createdBy
        });
    });

    return sessionRef.id;
}


/* -------------------------------------------------------------------------- */
/* Update override session                                                   */
/* -------------------------------------------------------------------------- */

export async function updateSession(date, sessionId, sessionData) {
    const overrideRef = getOverrideRef(date);
    const sessionRef = getSessionRef(date, sessionId);

    await runTransaction(db, async transaction => {
        const overrideSnapshot = await transaction.get(overrideRef);

        if (!overrideSnapshot.exists()) {
            throw new Error("Date override not found.");
        }

        if (overrideSnapshot.data().type === "CLOSED") {
            throw new Error(
                "This date is closed. Reopen it before editing sessions."
            );
        }

        const sessionSnapshot = await transaction.get(sessionRef);

        if (!sessionSnapshot.exists()) {
            throw new Error("Session not found.");
        }

        if (sessionSnapshot.data().status !== "ACTIVE") {
            throw new Error("This session is no longer active.");
        }

        // Read and increment the cache version before performing writes.
        await incrementCacheVersion(transaction, "override");

        transaction.update(sessionRef, {
            ...sessionData,
            updatedAt: serverTimestamp()
        });

        transaction.update(overrideRef, {
            updatedAt: serverTimestamp()
        });
    });
}


/* -------------------------------------------------------------------------- */
/* Soft-delete override session                                              */
/* -------------------------------------------------------------------------- */

export async function softDeleteSession(date, sessionId) {
    const overrideRef = getOverrideRef(date);
    const sessionRef = getSessionRef(date, sessionId);

    await runTransaction(db, async transaction => {
        const overrideSnapshot = await transaction.get(overrideRef);

        if (!overrideSnapshot.exists()) {
            throw new Error("Date override not found.");
        }

        if (overrideSnapshot.data().type === "CLOSED") {
            throw new Error(
                "This date is closed. Reopen it before deleting sessions."
            );
        }

        const sessionSnapshot = await transaction.get(sessionRef);

        if (!sessionSnapshot.exists()) {
            throw new Error("Session not found.");
        }

        if (sessionSnapshot.data().status !== "ACTIVE") {
            throw new Error("This session is already deleted.");
        }

        // Read and increment the cache version before performing writes.
        await incrementCacheVersion(transaction, "override");

        transaction.update(sessionRef, {
            status: "DELETED",
            deletedAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });

        transaction.update(overrideRef, {
            updatedAt: serverTimestamp()
        });
    });
}


/* -------------------------------------------------------------------------- */
/* Close date                                                                 */
/* -------------------------------------------------------------------------- */

export async function closeOverrideDate(date, updatedBy) {
    const overrideRef = getOverrideRef(date);

    await runTransaction(db, async transaction => {
        const overrideSnapshot = await transaction.get(overrideRef);

        if (
            overrideSnapshot.exists() &&
            overrideSnapshot.data().type === "CLOSED"
        ) {
            throw new Error("This date is already closed.");
        }

        // Preserve the previous date type so reopening restores its state.
        const previousType = overrideSnapshot.exists()
            ? overrideSnapshot.data().type
            : "REOPENED";

        await incrementCacheVersion(transaction, "override");

        if (!overrideSnapshot.exists()) {
            transaction.set(overrideRef, {
                date,
                type: "CLOSED",
                previousType,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                createdBy: updatedBy,
                updatedBy
            });
        } else {
            transaction.update(overrideRef, {
                type: "CLOSED",
                previousType,
                updatedAt: serverTimestamp(),
                updatedBy
            });
        }
    });
}

/* -------------------------------------------------------------------------- */
/* Reopen date                                                                */
/* -------------------------------------------------------------------------- */

export async function reopenOverrideDate(date, updatedBy) {
    const overrideRef = getOverrideRef(date);

    await runTransaction(db, async transaction => {
        const overrideSnapshot = await transaction.get(overrideRef);

        if (!overrideSnapshot.exists()) {
            throw new Error("Date override not found.");
        }

        const overrideData = overrideSnapshot.data();

        if (overrideData.type !== "CLOSED") {
            throw new Error("This date is not closed.");
        }

        await incrementCacheVersion(transaction, "override");

        transaction.update(overrideRef, {
            type: overrideData.previousType || "REOPENED",
            previousType: null,
            updatedAt: serverTimestamp(),
            updatedBy
        });
    });
}

/* -------------------------------------------------------------------------- */
/* Discard date overrides                                                     */
/* -------------------------------------------------------------------------- */

export async function discardDateOverrides(date) {
    const overrideRef = getOverrideRef(date);
    const sessionsCollection = getSessionsCollection(date);

    // Verify that a date override exists.
    const overrideSnapshot = await getDoc(overrideRef);

    if (!overrideSnapshot.exists()) {
        throw new Error("No date overrides found.");
    }

    const overrideData = overrideSnapshot.data();

    if (
        !["CUSTOM", "CLOSED"].includes(overrideData.type)
    ) {
        throw new Error("This date has no discardable overrides.");
    }

    // Fetch every session, including soft-deleted sessions.
    const sessionsSnapshot = await getDocs(sessionsCollection);

    const MAX_SESSION_DOCUMENTS = 498;

    if (sessionsSnapshot.size > MAX_SESSION_DOCUMENTS) {
        throw new Error(
            "This date contains too many session records to reset in one operation."
        );
    }

    const batch = writeBatch(db);

    sessionsSnapshot.docs.forEach(sessionDocument => {
        batch.delete(sessionDocument.ref);
    });

    // Delete the date override.
    batch.delete(overrideRef);

    // Increment the override cache version in the same atomic batch.
    const metadataRef = doc(db, "metadata", "cacheVersions");

    batch.update(metadataRef, {
        override: increment(1),
        updatedAt: serverTimestamp()
    });

    await batch.commit();
}

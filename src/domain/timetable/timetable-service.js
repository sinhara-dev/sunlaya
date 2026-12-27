
import { auth } from "../../foundation/firebase/firebase.js";

import {
    getWeeklyTimetable as fetchWeeklyTimetable,
    createSession,
    updateSession,
    softDeleteSession
} from "./timetable-repository.js";

import {
    validateActiveTrainer
} from "../trainer/trainer-service.js";

export const WEEKDAYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday"
];

let weeklyTimetableCache = null;

function validateWeekday(weekday) {
    if (!WEEKDAYS.includes(weekday)) {
        throw new Error("Invalid weekday.");
    }
}

function validateSession(session) {
    const {
        name,
        startTime,
        endTime,
        trainerId,
        price
    } = session;

    if (typeof name !== "string" || !name.trim()) {
        throw new Error("Session name is required.");
    }

    const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

    if (!timePattern.test(startTime)) {
        throw new Error("Invalid session start time.");
    }

    if (!timePattern.test(endTime)) {
        throw new Error("Invalid session end time.");
    }

    if (endTime <= startTime) {
        throw new Error("End time must be later than start time.");
    }

    if (
        typeof price !== "number" ||
        !Number.isFinite(price) ||
        price < 0
    ) {
        throw new Error("Price must be a valid non-negative number.");
    }

    return validateActiveTrainer(trainerId);
}

function getCurrentUserId() {
    const user = auth.currentUser;

    if (!user) {
        throw new Error("You must be logged in to manage sessions.");
    }

    return user.uid;
}

function getSessionData(session) {
    return {
        name: session.name.trim(),
        startTime: session.startTime,
        endTime: session.endTime,
        trainerId: session.trainerId.trim(),
        price: session.price,
        updatedBy: getCurrentUserId()
    };
}

export async function getWeeklyTimetable() {
    const timetable = await fetchWeeklyTimetable();

    weeklyTimetableCache = timetable;

    return timetable;
}

export async function getSessionsForWeekday(weekday) {
    validateWeekday(weekday);

    if (!weeklyTimetableCache) {
        await getWeeklyTimetable();
    }

    return weeklyTimetableCache[weekday] ?? [];
}

export async function addSession(weekday, session) {
    validateWeekday(weekday);
    await validateSession(session);

    const createdBy = getCurrentUserId();

    const sessionId = await createSession(weekday, {
        ...getSessionData(session),
        createdBy
    });

    weeklyTimetableCache = null;

    return sessionId;
}

export async function editSession(weekday, sessionId, session) {
    validateWeekday(weekday);

    if (!sessionId) {
        throw new Error("Session ID is required.");
    }

    await validateSession(session);

    await updateSession(
        weekday,
        sessionId,
        getSessionData(session)
    );

    weeklyTimetableCache = null;
}

export async function deleteSession(weekday, sessionId) {
    validateWeekday(weekday);

    if (!sessionId) {
        throw new Error("Session ID is required.");
    }

    const updatedBy = getCurrentUserId();

    await softDeleteSession(weekday, sessionId, updatedBy);

    weeklyTimetableCache = null;
}

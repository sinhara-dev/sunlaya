import { auth } from "../../foundation/firebase/firebase.js";

import {
    getUpcomingOverrides as fetchUpcomingOverrides,
    createSession,
    updateSession,
    softDeleteSession,
    closeOverrideDate,
    reopenOverrideDate
} from "./override-repository.js";

import {
    validateActiveTrainer
} from "../trainer/trainer-service.js";

export const OVERRIDE_TYPES = {
    CUSTOM: "CUSTOM",
    CLOSED: "CLOSED",
    REOPENED: "REOPENED"
};

function validateDate(date) {
    if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
        throw new Error("Invalid date. Expected YYYY-MM-DD.");
    }

    const parsedDate = new Date(`${date}T00:00:00`);

    if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date
    ) {
        throw new Error("Invalid calendar date.");
    }
}

function validateDateRange(startDate, endDate) {
    validateDate(startDate);
    validateDate(endDate);

    if (startDate > endDate) {
        throw new Error("Start date cannot be after end date.");
    }
}

function getCurrentUserId() {
    const user = auth.currentUser;

    if (!user) {
        throw new Error("You must be logged in to manage overrides.");
    }

    return user.uid;
}

function getTodayDateString() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

async function validateSession(session) {
    if (!session || typeof session !== "object") {
        throw new Error("Invalid session details.");
    }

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

    if (name.trim().length > 100) {
        throw new Error("Session name cannot exceed 100 characters.");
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

    await validateActiveTrainer(trainerId);

    return {
        name: name.trim(),
        trainerId: trainerId.trim(),
        startTime,
        endTime,
        price
    };
}

export async function getUpcomingOverrides() {
    const today = getTodayDateString();

    const overrides = await fetchUpcomingOverrides();

    return overrides.filter(override => override.date >= today);
}

export async function addOverrideSession(date, session) {
    validateDate(date);

    const sessionData = await validateSession(session);
    const createdBy = getCurrentUserId();

    return createSession(date, sessionData, createdBy);
}

export async function editOverrideSession(date, sessionId, session) {
    validateDate(date);

    if (typeof sessionId !== "string" || !sessionId.trim()) {
        throw new Error("Session ID is required.");
    }

    const sessionData = await validateSession(session);

    await updateSession(
        date,
        sessionId,
        sessionData
    );
}

export async function deleteOverrideSession(date, sessionId) {
    validateDate(date);

    if (typeof sessionId !== "string" || !sessionId.trim()) {
        throw new Error("Session ID is required.");
    }

    await softDeleteSession(date, sessionId);
}

export async function closeDay(date) {
    validateDate(date);

    getCurrentUserId();

    await closeOverrideDate(date);
}

export async function reopenDay(date) {
    validateDate(date);

    getCurrentUserId();

    await reopenOverrideDate(date);
}

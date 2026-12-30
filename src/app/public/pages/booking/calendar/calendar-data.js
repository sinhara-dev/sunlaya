
import {
    getWeeklyTimetable
} from "../../../../../domain/timetable/timetable-service.js";

import {
    getUpcomingOverrides
} from "../../../../../domain/override/override-service.js";

import {
    getBookedSessionsForDate
} from "../../../../../domain/booking/booking-service.js";


const OVERRIDE_TYPES = {
    CUSTOM: "CUSTOM",
    CLOSED: "CLOSED",
    REOPENED: "REOPENED"
};


// --------------------------------------------------
// Date utilities
// --------------------------------------------------

export function getLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


export function getTodayDateString() {
    return getLocalDateString(new Date());
}


function getWeekday(date) {
    const weekdays = [
        "sunday",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday"
    ];

    return weekdays[date.getDay()];
}


function getDateFromString(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day);
}


export function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}


// --------------------------------------------------
// Override handling
// --------------------------------------------------

function createOverrideMap(overrides) {
    return new Map(
        overrides.map(override => [
            override.date,
            override
        ])
    );
}


function getSessionsForDate(date, weeklyTimetable, overrideMap) {
    const override = overrideMap.get(date);

    if (override) {
        switch (override.type) {
            case OVERRIDE_TYPES.CLOSED:
                return [];

            case OVERRIDE_TYPES.CUSTOM:
                return override.sessions ?? [];

            case OVERRIDE_TYPES.REOPENED:
                // A reopened date without a custom snapshot
                // uses the current weekly timetable.
                break;

            default:
                throw new Error(
                    `Unsupported override type for ${date}: ${override.type}`
                );
        }
    }

    const weekday = getWeekday(getDateFromString(date));

    return weeklyTimetable[weekday] ?? [];
}


// --------------------------------------------------
// Availability calculation
// --------------------------------------------------

function isSessionUnavailable(session, bookedSessions) {
    return bookedSessions.some(bookedSession => {
        if (bookedSession.status !== "CONFIRMED") {
            return false;
        }

        if (bookedSession.trainerId !== session.trainerId) {
            return false;
        }

        // A session is unavailable if it overlaps
        // any confirmed booking for the same trainer.
        return (
            session.startTime < bookedSession.endTime &&
            bookedSession.startTime < session.endTime
        );
    });
}


function getDateAvailability(sessions, bookedSessions) {
    if (sessions.length === 0) {
        return "NONE";
    }

    const hasAvailableSession = sessions.some(
        session => !isSessionUnavailable(session, bookedSessions)
    );

    return hasAvailableSession ? "AVAILABLE" : "FULL";
}


function createCalendarDateData(date, sessions, bookedSessions) {
    return {
        date,
        sessions,
        bookedSessions,
        availability: getDateAvailability(sessions, bookedSessions)
    };
}

export async function fetchDateAvailability(
    date,
    weeklyTimetable,
    overrideMap
) {
    const sessions = getSessionsForDate(
        date,
        weeklyTimetable,
        overrideMap
    );

    const bookedSessions = sessions.length > 0
        ? await getBookedSessionsForDate(date)
        : [];

    return createCalendarDateData(
        date,
        sessions,
        bookedSessions.filter(
            session => session.status === "CONFIRMED"
        )
    );
}


// --------------------------------------------------
// Base data
// --------------------------------------------------

export async function fetchCalendarBaseData() {
    const [
        weeklyTimetable,
        overrides
    ] = await Promise.all([
        getWeeklyTimetable(),
        getUpcomingOverrides()
    ]);

    return {
        weeklyTimetable,
        overrideMap: createOverrideMap(overrides)
    };
}


// --------------------------------------------------
// Monthly availability
// --------------------------------------------------

export async function fetchMonthAvailability(
    year,
    month,
    weeklyTimetable,
    overrideMap
) {
    const today = getTodayDateString();
    const daysInMonth = getDaysInMonth(year, month);

    const dateSessions = [];

    // Resolve the sessions available on each date.
    for (let day = 1; day <= daysInMonth; day++) {
        const date = getLocalDateString(
            new Date(year, month, day)
        );

        if (date < today) {
            continue;
        }

        const sessions = getSessionsForDate(
            date,
            weeklyTimetable,
            overrideMap
        );

        dateSessions.push({
            date,
            sessions
        });
    }

    // Fetch booked sessions only for dates that have sessions.
    const datesWithSessions = dateSessions.filter(
        item => item.sessions.length > 0
    );

    const bookedSessionResults = await Promise.all(
        datesWithSessions.map(async item => ({
            date: item.date,
            bookedSessions: await getBookedSessionsForDate(item.date)
        }))
    );

    const bookedSessionsMap = new Map(
        bookedSessionResults.map(item => [
            item.date,
            item.bookedSessions
        ])
    );

    const dateDataMap = new Map();

    // Calculate availability for current and future dates.
    for (const item of dateSessions) {
        const bookedSessions = (bookedSessionsMap.get(item.date) ?? []).
            filter(session => session.status === "CONFIRMED");

        dateDataMap.set(
            item.date,
            createCalendarDateData(
                item.date,
                item.sessions,
                bookedSessions
            )
        );
    }

    // Include past dates so the calendar can render them disabled.
    for (let day = 1; day <= daysInMonth; day++) {
        const date = getLocalDateString(
            new Date(year, month, day)
        );

        if (date >= today) {
            continue;
        }

        dateDataMap.set(
            date,
            createCalendarDateData(date, [], [])
        );
    }

    return dateDataMap;
}

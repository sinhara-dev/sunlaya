
const routes = {
    "/app/home": {
        tab: "home",
        root: true
    },

    "/app/schedule": {
        tab: "schedule",
        root: true
    },
    "/app/schedule/timetable": {
        tab: "schedule"
    },
    "/app/schedule/weekday-editor": {
        tab: "schedule",
        validateParams: params =>
            typeof params.weekday === "string"
    },
    "/app/schedule/overrides": {
        tab: "schedule"
    },
    "/app/schedule/overrides/date-editor":{
        tab: "schedule",
        validateParams: params =>
            typeof params.date === "string"
    },

    "/app/bookings": {
        tab: "bookings",
        root: true
    },
    "/app/bookings/create": {
        tab: "bookings"
    },
    "/app/bookings/reschedule": {
        tab: "bookings",
        validateParams: params =>
            typeof params.bookingId === "string"
    },
    "/app/bookings/customer-history": {
        tab: "bookings",
        validateParams: params =>
            typeof params.customerId === "string"
    },

    "/app/more": {
        tab: "more",
        root: true
    },
    "/app/more/users": {
        tab: "more"
    },
    "/app/more/trainers": {
        tab: "more"
    },
    "/app/more/profile": {
        tab: "more"
    }
};

const tabRoots = {
    home: "/app/home",
    schedule: "/app/schedule",
    bookings: "/app/bookings",
    more: "/app/more"
};

export const routeRegistry = Object.freeze({
    routes: Object.freeze(routes),
    tabRoots: Object.freeze(tabRoots),

    get(route) {
        return routes[route] ?? null;
    },

    getTabRoot(tab) {
        return tabRoots[tab] ?? null;
    },

    getTabs() {
        return Object.keys(tabRoots);
    },

    validate(route, params = {}) {
        const definition = routes[route];

        if (!definition) {
            return false;
        }

        if (
            !params ||
            typeof params !== "object" ||
            Array.isArray(params)
        ) {
            return false;
        }

        if (definition.validateParams) {
            return definition.validateParams(params);
        }

        return true;
    }
});

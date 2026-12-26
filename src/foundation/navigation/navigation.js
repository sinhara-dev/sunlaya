
import { routeRegistry } from "./route-registry.js";

import {
    NAVIGATION_STATE_KEY,
    createInitialState,
    cloneState,
    getCurrentRoute,
    navigateState,
    switchTabState,
    replaceRouteState,
    addOverlayState,
    clearOverlaysState,
    validateState
} from "./navigation-state.js";

function isStandaloneApp() {
    return (
        window.matchMedia?.("(display-mode: standalone)").matches ||
        navigator.standalone === true
    );
}

function readRouteFromURL() {
    const url = new URL(window.location.href);

    const route = url.searchParams.get("route");
    const rawParams = url.searchParams.get("params");

    let params = {};

    if (rawParams) {
        try {
            params = JSON.parse(rawParams);
        } catch {
            params = {};
        }
    }

    if (
        !routeRegistry.get(route) ||
        !routeRegistry.validate(route, params)
    ) {
        return {
            route: routeRegistry.getTabRoot("home"),
            params: {}
        };
    }

    return { route, params };
}

function buildRouteURL(state) {
    const current = getCurrentRoute(state);

    const url = new URL(window.location.href);

    url.searchParams.set("route", current.route);

    if (Object.keys(current.params).length > 0) {
        url.searchParams.set(
            "params",
            JSON.stringify(current.params)
        );
    } else {
        url.searchParams.delete("params");
    }

    return url.pathname + url.search + url.hash;
}

function getStoredNavigationState(historyState) {
    return historyState?.[NAVIGATION_STATE_KEY] ?? null;
}

function wrapHistoryState(state) {
    const existing = window.history.state;

    return {
        ...(existing && typeof existing === "object" ? existing : {}),
        [NAVIGATION_STATE_KEY]: cloneState(state)
    };
}

class Navigation {
    constructor() {
        this.state = null;
        this.listeners = new Set();
        this.started = false;

        this.handlePopState = this.handlePopState.bind(this);
    }

    start() {
        if (this.started) {
            return;
        }

        this.started = true;

        window.addEventListener(
            "popstate",
            this.handlePopState
        );

        const storedState = getStoredNavigationState(
            window.history.state
        );

        if (validateState(storedState)) {
            this.state = cloneState(storedState);

            // If this is a normal browser and the restored state
            // is the initial boundary, restore its exit guard.
            if (
                !isStandaloneApp() &&
                this.state.boundary === "base"
            ) {
                this.addBoundaryGuard();
            }
        } else {
            const initial = readRouteFromURL();

            this.state = createInitialState(
                initial.route,
                initial.params
            );

            this.state.boundary = "base";

            window.history.replaceState(
                wrapHistoryState(this.state),
                "",
                buildRouteURL(this.state)
            );

            // Normal browser: prevent Back from unexpectedly
            // navigating to the public website at the dashboard root.
            //
            // Installed PWA: leave the initial browser entry alone,
            // allowing the OS to handle the final Back action.
            if (!isStandaloneApp()) {
                this.addBoundaryGuard();
            }
        }

        this.notify();
    }

    stop() {
        if (!this.started) {
            return;
        }

        window.removeEventListener(
            "popstate",
            this.handlePopState
        );

        this.listeners.clear();
        this.started = false;
    }

    addBoundaryGuard() {
        const guardState = cloneState(this.state);

        guardState.boundary = "guard";

        window.history.pushState(
            wrapHistoryState(guardState),
            "",
            buildRouteURL(guardState)
        );

        this.state = guardState;
    }

    persist(nextState, replace = false) {
        nextState.boundary = null;

        const method = replace ? "replaceState" : "pushState";

        window.history[method](
            wrapHistoryState(nextState),
            "",
            buildRouteURL(nextState)
        );

        this.state = nextState;

        this.notify();
    }

    notify() {
        if (!this.state) {
            return;
        }

        const snapshot = this.getCurrentState();

        for (const listener of this.listeners) {
            listener(snapshot);
        }
    }

    subscribe(listener) {
        if (typeof listener !== "function") {
            throw new Error("Navigation listener must be a function.");
        }

        this.listeners.add(listener);

        if (this.state) {
            listener(this.getCurrentState());
        }

        return () => {
            this.listeners.delete(listener);
        };
    }

    getCurrentState() {
        return this.state ? cloneState(this.state) : null;
    }

    getCurrentRoute() {
        return this.state ? getCurrentRoute(this.state) : null;
    }

    getActiveTab() {
        return this.state?.activeTab ?? null;
    }

    getOverlays() {
        return cloneState(this.state?.overlays ?? []);
    }

    navigate(route, params = {}) {
        if (!this.state) {
            throw new Error("Navigation has not been started.");
        }

        const currentRoute = getCurrentRoute(this.state);

        const sameRoute =
            currentRoute.route === route &&
            JSON.stringify(currentRoute.params) ===
            JSON.stringify(params);

        if (sameRoute && this.state.overlays.length === 0) {
            return;
        }

        let current = this.state;

        if (current.overlays.length > 0) {
            current = clearOverlaysState(current);
            this.persist(current, true);
        }

        if (
            currentRoute.route === route &&
            JSON.stringify(currentRoute.params) ===
            JSON.stringify(params)
        ) {
            return;
        }

        const next = navigateState(current, route, params);

        this.persist(next);
    }

    replace(route, params = {}) {
        if (!this.state) {
            throw new Error("Navigation has not been started.");
        }

        const next = replaceRouteState(
            this.state,
            route,
            params
        );

        this.persist(next, true);
    }

    switchTab(tabName) {
        if (!this.state) {
            throw new Error("Navigation has not been started.");
        }

        let current = this.state;

        // Selecting a tab dismisses transient overlays.
        // Replace first, so Back won't unexpectedly reopen one.
        if (current.overlays.length > 0) {
            current = clearOverlaysState(current);
            this.persist(current, true);
        }

        // Selecting the active tab does not reset its screen.
        if (current.activeTab === tabName) {
            return;
        }

        const next = switchTabState(current, tabName);

        this.persist(next);
    }

    openOverlay(overlay) {
        if (!this.state) {
            throw new Error("Navigation has not been started.");
        }

        const next = addOverlayState(this.state, overlay);

        this.persist(next);
    }

    closeOverlay() {
        if (!this.state?.overlays.length) {
            return;
        }

        // Overlay creation already created a browser history entry.
        // Back restores the exact previous overlay/screen state.
        window.history.back();
    }

    back() {
        if (!this.state) {
            return;
        }

        // Browser Back and physical Back both arrive through popstate.
        window.history.back();
    }

    handlePopState(event) {
        const previousState = getStoredNavigationState(
            event.state
        );

        if (!validateState(previousState)) {
            if (!isStandaloneApp() && this.state) {
                // Recover rather than allowing an accidental exit
                // through an invalid/external history entry.
                this.addBoundaryGuard();
            }

            return;
        }

        // We reached the initial dashboard entry.
        // In a normal browser, restore the guard so another Back
        // cannot navigate to the public website.
        if (
            !isStandaloneApp() &&
            previousState.boundary === "base"
        ) {
            this.state = cloneState(previousState);
            this.addBoundaryGuard();
            this.notify();
            return;
        }

        this.state = cloneState(previousState);
        this.notify();
    }
}

export const navigation = new Navigation();

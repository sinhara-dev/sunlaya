
import { routeRegistry } from "./route-registry.js";

export const NAVIGATION_STATE_KEY = "__sunlayaNavigation";
export const NAVIGATION_VERSION = 1;

export function createRouteEntry(route, params = {}) {
    return {
        route,
        params: structuredClone(params)
    };
}

export function cloneState(state) {
    return structuredClone(state);
}

export function createInitialState(route, params = {}) {
    const definition = routeRegistry.get(route);

    if (!definition || !routeRegistry.validate(route, params)) {
        throw new Error(`Invalid initial route: ${route}`);
    }

    const tabs = {};

    for (const [tab, rootRoute] of Object.entries(
        routeRegistry.tabRoots
    )) {
        tabs[tab] = {
            entries: [
                createRouteEntry(rootRoute)
            ],
            index: 0
        };
    }

    const selectedTab = definition.tab;

    // When opening an internal deep link directly,
    // preserve the tab root as the previous screen.
    if (route !== routeRegistry.getTabRoot(selectedTab)) {
        tabs[selectedTab].entries.push(
            createRouteEntry(route, params)
        );

        tabs[selectedTab].index = 1;
    }

    return {
        version: NAVIGATION_VERSION,
        activeTab: selectedTab,
        tabs,
        overlays: [],
        boundary: null
    };
}

export function getCurrentEntry(state) {
    const tab = state.tabs[state.activeTab];

    if (!tab) {
        return null;
    }

    return tab.entries[tab.index] ?? null;
}

export function getCurrentRoute(state) {
    const entry = getCurrentEntry(state);

    if (!entry) {
        return null;
    }

    return {
        route: entry.route,
        params: structuredClone(entry.params),
        tab: state.activeTab
    };
}

export function navigateState(state, route, params = {}) {
    const definition = routeRegistry.get(route);

    if (!definition) {
        throw new Error(`Invalid route: ${route}`);
    }

    if (!routeRegistry.validate(route, params)) {
        throw new Error(`Invalid route params: ${route}: ${JSON.stringify(params)}`);
    }    

    const next = cloneState(state);
    const tabName = definition.tab;

    next.activeTab = tabName;

    const tab = next.tabs[tabName];

    // Discard forward entries in this tab when creating
    // a new navigation branch.
    tab.entries = tab.entries.slice(0, tab.index + 1);

    const current = tab.entries[tab.index];

    const sameEntry =
        current.route === route &&
        JSON.stringify(current.params) === JSON.stringify(params);

    if (!sameEntry) {
        tab.entries.push(createRouteEntry(route, params));
        tab.index = tab.entries.length - 1;
    }

    next.overlays = [];
    next.boundary = null;

    return next;
}

export function switchTabState(state, tabName) {
    if (!routeRegistry.getTabRoot(tabName)) {
        throw new Error(`Invalid tab: ${tabName}`);
    }

    const next = cloneState(state);

    next.activeTab = tabName;
    next.overlays = [];
    next.boundary = null;

    // Crucially, do not modify the destination tab's entries.
    return next;
}

export function replaceRouteState(state, route, params = {}) {
    const definition = routeRegistry.get(route);

    if (!definition || !routeRegistry.validate(route, params)) {
        throw new Error(`Invalid route: ${route}`);
    }

    const next = cloneState(state);
    const tabName = definition.tab;

    next.activeTab = tabName;

    const tab = next.tabs[tabName];

    tab.entries[tab.index] = createRouteEntry(route, params);
    tab.entries = tab.entries.slice(0, tab.index + 1);

    next.overlays = [];
    next.boundary = null;

    return next;
}

export function addOverlayState(state, overlay) {
    if (!overlay || typeof overlay.id !== "string" || !overlay.id) {
        throw new Error("An overlay requires a valid id.");
    }

    const next = cloneState(state);

    next.overlays.push({
        id: overlay.id,
        params: structuredClone(overlay.params ?? {})
    });

    next.boundary = null;

    return next;
}

export function clearOverlaysState(state) {
    const next = cloneState(state);
    next.overlays = [];

    return next;
}

export function validateState(state) {
    if (
        !state ||
        state.version !== NAVIGATION_VERSION ||
        !routeRegistry.getTabRoot(state.activeTab) ||
        !state.tabs ||
        !Array.isArray(state.overlays)
    ) {
        return false;
    }

    for (const [tabName, rootRoute] of Object.entries(
        routeRegistry.tabRoots
    )) {
        const tab = state.tabs[tabName];

        if (
            !tab ||
            !Array.isArray(tab.entries) ||
            tab.entries.length === 0 ||
            !Number.isInteger(tab.index) ||
            tab.index < 0 ||
            tab.index >= tab.entries.length
        ) {
            return false;
        }

        for (const entry of tab.entries) {
            const definition = routeRegistry.get(entry.route);

            if (
                !definition ||
                definition.tab !== tabName ||
                !routeRegistry.validate(entry.route, entry.params)
            ) {
                return false;
            }
        }

        if (
            state.tabs[tabName].entries[0].route !== rootRoute
        ) {
            return false;
        }
    }

    return state.overlays.every(overlay =>
        overlay &&
        typeof overlay.id === "string" &&
        overlay.params &&
        typeof overlay.params === "object" &&
        !Array.isArray(overlay.params)
    );
}

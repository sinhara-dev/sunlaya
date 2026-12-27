import { renderPublicPage } from "./public.js";

const PUBLIC_ROUTES = {
    "/": "home",
    "/booking": "booking",
    "/my-bookings": "my-bookings",
    "/login": "login"
};

function normalizePath(pathname) {
    if (pathname.length > 1) {
        return pathname.replace(/\/+$/, "");
    }

    return pathname;
}

export function isPublicRoute(pathname = window.location.pathname) {
    return Object.hasOwn(
        PUBLIC_ROUTES,
        normalizePath(pathname)
    );
}

export function initializePublicNavigation(
    container,
    pages,
    pageInitializers = {}
) {
    if (!container) {
        throw new Error("Public navigation requires an app container.");
    }

    let cleanupCurrentPage = null;

    function getCurrentRoute() {
        const pathname = normalizePath(window.location.pathname);

        return PUBLIC_ROUTES[pathname] ?? null;
    }

    function renderCurrentRoute() {
        const route = getCurrentRoute();

        if (!route) {
            return false;
        }

        const renderPage = pages[route];

        if (typeof renderPage !== "function") {
            throw new Error(`Public page renderer is missing: ${route}`);
        }

        cleanupCurrentPage?.();

        const cleanupPageLayout = renderPublicPage(
            container,
            renderPage()
        );

        const cleanupPageModule = pageInitializers[route]?.(container);

        cleanupCurrentPage = () => {
            cleanupPageModule?.();
            cleanupPageLayout?.();
        };

        return true;
    }

    function scrollToCurrentHash() {
        const hash = window.location.hash;

        if (!hash) {
            window.scrollTo(0, 0);
            return;
        }

        let targetId;

        try {
            targetId = decodeURIComponent(hash.slice(1));
        } catch {
            window.scrollTo(0, 0);
            return;
        }

        const target = document.getElementById(targetId);

        if (target && container.contains(target)) {
            target.scrollIntoView({ behavior: "smooth" });
        } else {
            window.scrollTo(0, 0);
        }
    }

    function navigate(url, { replace = false } = {}) {
        const route = PUBLIC_ROUTES[normalizePath(url.pathname)];

        if (!route) {
            return false;
        }

        const currentURL = new URL(window.location.href);

        const sameURL =
            currentURL.pathname === url.pathname &&
            currentURL.search === url.search &&
            currentURL.hash === url.hash;

        if (sameURL) {
            return true;
        }

        const previousRoute = getCurrentRoute();

        if (replace) {
            window.history.replaceState(
                window.history.state,
                "",
                url
            );
        } else {
            window.history.pushState(
                window.history.state,
                "",
                url
            );
        }

        if (
            previousRoute !== route ||
            !container.querySelector("#public-site")
        ) {
            renderCurrentRoute();
        }

        requestAnimationFrame(scrollToCurrentHash);

        return true;
    }

    function handleDocumentClick(event) {
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }

        const link = event.target.closest("a[href]");

        if (
            !link ||
            link.target ||
            link.hasAttribute("download") ||
            link.relList.contains("external")
        ) {
            return;
        }

        const url = new URL(link.href, window.location.href);

        if (url.origin !== window.location.origin) {
            return;
        }

        if (!isPublicRoute(url.pathname)) {
            return;
        }

        event.preventDefault();
        navigate(url);
    }

    function handlePopState() {
        if (!renderCurrentRoute()) {
            return;
        }

        requestAnimationFrame(scrollToCurrentHash);
    }

    container.addEventListener("click", handleDocumentClick);
    window.addEventListener("popstate", handlePopState);

    if (!isPublicRoute()) {
        window.history.replaceState(
            window.history.state,
            "",
            "/"
        );
    }

    renderCurrentRoute();
    requestAnimationFrame(scrollToCurrentHash);

    return function cleanupPublicNavigation() {
        container.removeEventListener("click", handleDocumentClick);
        window.removeEventListener("popstate", handlePopState);

        cleanupCurrentPage?.();
        cleanupCurrentPage = null;
    };
}

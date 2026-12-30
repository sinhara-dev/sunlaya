
const INSTALL_BUTTON_SELECTOR = ".install-app-button";

let deferredInstallPrompt = null;
let installPromptInitialized = false;

export function renderHeader() {
    return `
        <header class="site-header">
            <a class="logo" href="/#home" aria-label="Sunlaya Home">
                Sunlaya
            </a>

            <button
                type="button"
                class="language-toggle"
                id="language-toggle"
                aria-label="Switch language"
            >
                മലയാളം
            </button>

            <button
                type="button"
                class="menu-button"
                aria-label="Open navigation menu"
                aria-expanded="false"
                aria-controls="site-navigation"
            >
                <span></span>
                <span></span>
                <span></span>
            </button>
            
            <button
                type="button"
                class="menu-overlay"
                aria-label="Close navigation menu"
                tabindex="-1"
            ></button>            

            <nav
                class="navigation"
                id="site-navigation"
                aria-label="Main navigation"
            >
                <a href="/#home">Home</a>
                <a href="/#about">About</a>
                <a href="/#programs">Programs</a>
                <a href="/#booking">Contact</a>
                <a href="/booking">Book a Session</a>
                <a href="/my-bookings">My Bookings</a>
                <a href="/login" class="nav-cta">
                    Staff Login
                </a>

                <button
                    type="button"
                    class="install-app-button"
                    hidden
                >
                    <span aria-hidden="true">↓</span>
                    Install App
                </button>
            </nav>
        </header>
    `;
}

function isStandaloneMode() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true
    );
}

function isIOSDevice() {
    return (
        /iPad|iPhone|iPod/.test(window.navigator.userAgent) ||
        (
            window.navigator.platform === "MacIntel" &&
            window.navigator.maxTouchPoints > 1
        )
    );
}

function updateInstallButtons(container = document) {
    const buttons = container.querySelectorAll(
        INSTALL_BUTTON_SELECTOR
    );

    const shouldShow =
        !isStandaloneMode() &&
        (Boolean(deferredInstallPrompt) || isIOSDevice());

    buttons.forEach(button => {
        button.hidden = !shouldShow;
    });
}

function initializeInstallPrompt() {
    if (installPromptInitialized) {
        updateInstallButtons();
        return;
    }

    installPromptInitialized = true;

    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();

        deferredInstallPrompt = event;
        updateInstallButtons();
    });

    window.addEventListener("appinstalled", () => {
        deferredInstallPrompt = null;
        updateInstallButtons();
    });

    updateInstallButtons();
}

async function handleInstallClick() {
    if (isStandaloneMode()) {
        return;
    }

    if (deferredInstallPrompt) {
        const installPrompt = deferredInstallPrompt;
        deferredInstallPrompt = null;

        try {
            await installPrompt.prompt();
            await installPrompt.userChoice;
        } catch (error) {
            console.error("Unable to show the install prompt:", error);
        }

        updateInstallButtons();
        return;
    }

    if (isIOSDevice()) {
        alert(
            "To install Sunlaya:\n\n" +
            "1. Open this website in Safari.\n" +
            "2. Tap the Share button.\n" +
            "3. Select 'Add to Home Screen'.\n" +
            "4. Tap 'Add'."
        );
    }
}

export function initializeHeader(container) {
    const header = container.querySelector(".site-header");

    if (!header) {
        throw new Error("Public header element was not found.");
    }

    const menuButton = header.querySelector(".menu-button");
    const navigation = header.querySelector(".navigation");
    const installButton = header.querySelector(INSTALL_BUTTON_SELECTOR);
    const menuOverlay = header.querySelector(".menu-overlay");

    if (!menuButton || !navigation) {
        throw new Error("Public header navigation elements are missing.");
    }

    const controller = new AbortController();
    const { signal } = controller;

    function closeMenu() {
        header.classList.remove("menu-open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Open navigation menu");
    }

    function toggleMenu() {
        const isOpen = header.classList.toggle("menu-open");

        menuButton.setAttribute("aria-expanded", String(isOpen));
        menuButton.setAttribute(
            "aria-label",
            isOpen ? "Close navigation menu" : "Open navigation menu"
        );
    }

    menuButton.addEventListener("click", toggleMenu, { signal });
    menuOverlay?.addEventListener("click", closeMenu, { signal });

    navigation.addEventListener("click", event => {
        if (event.target.closest("a")) {
            closeMenu();
        }
    }, { signal });

    document.addEventListener("click", event => {
        if (!header.contains(event.target)) {
            closeMenu();
        }
    }, { signal });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMenu();
        }
    }, { signal });

    installButton?.addEventListener("click", handleInstallClick, { signal });

    initializeInstallPrompt();

    return function cleanupHeader() {
        controller.abort();
        closeMenu();
    };
}

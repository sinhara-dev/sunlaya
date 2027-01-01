import {
    isNativeInstallAvailable,
    promptInstall,
    isAppInstalled
} from "../../../../foundation/pwa/install-prompt.js";

const INSTALL_BUTTON_SELECTOR = ".install-app-button";


export function renderHeader() {
    return `
        <header class="site-header">
            <a class="logo" href="/#home" aria-label="Sunlaya Home">
                SUNLAYA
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
                >
                    <span class="install-app-icon" aria-hidden="true">
                        ↓
                    </span>

                    <span class="install-app-content">
                        <span class="install-app-label">Install Sunlaya</span>
                        <span class="install-app-description">
                            Add to your device for quick access
                        </span>
                    </span>

                    <span class="install-app-arrow" aria-hidden="true">
                        →
                    </span>
                </button>
            </nav>
        </header>
    `;
}

function isStandaloneMode() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: minimal-ui)").matches ||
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

// function isAppInstalled() {
//     return isStandaloneMode();
// }

function updateInstallButtons(container = document) {
    const buttons = container.querySelectorAll(
        INSTALL_BUTTON_SELECTOR
    );

    const installed = isAppInstalled();

    buttons.forEach(button => {
        const label = button.querySelector(".install-app-label");

        if (label) {
            label.textContent = installed
                ? "App Already Installed"
                : "Install Sunlaya";
        }

        button.classList.toggle("app-installed", installed);
    });
}

async function handleInstallClick() {
    if (isAppInstalled()) {
        alert("Sunlaya is already installed on your device.");
        return;
    }

    const result = await promptInstall();

    updateInstallButtons();

    if (result.outcome === "installed" ||
        result.outcome === "accepted") {
        return;
    }

    if (result.outcome === "dismissed") {
        return;
    }

    showManualInstallInstructions();
}

function showManualInstallInstructions() {
    if (isIOSDevice()) {
        alert(
            "To install Sunlaya:\n\n" +
            "1. Open this website in Safari.\n" +
            "2. Tap the Share button.\n" +
            "3. Select 'Add to Home Screen'.\n" +
            "4. Tap 'Add'."
        );

        return;
    }

    const userAgent = window.navigator.userAgent;

    if (/Android/i.test(userAgent)) {
        alert(
            "To install Sunlaya:\n\n" +
            "1. Open the browser menu (⋮).\n" +
            "2. Select 'Install app' or 'Add to Home screen'.\n" +
            "3. Follow the installation instructions."
        );

        return;
    }

    if (/Safari/i.test(userAgent) && !/Chrome|Chromium|CriOS/i.test(userAgent)) {
        alert(
            "To install Sunlaya on your Mac:\n\n" +
            "1. Open this website in Safari.\n" +
            "2. Open the File menu.\n" +
            "3. Select 'Add to Dock'."
        );

        return;
    }

    alert(
        "Your browser hasn't provided a direct installation option.\n\n" +
        "Check your browser menu for 'Install Sunlaya', " +
        "'Install app', or 'Create shortcut'."
    );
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

    window.addEventListener(
        "sunlaya-install-state-change",
        () => updateInstallButtons(header),
        { signal }
    );

    updateInstallButtons(header);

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

    return function cleanupHeader() {
        controller.abort();
        closeMenu();
    };
}

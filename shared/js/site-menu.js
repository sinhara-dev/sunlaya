
const menuButton = document.getElementById("menu-button");
const siteHeader = document.querySelector(".site-header");
const navigation = document.getElementById("site-navigation");
const installButton = document.getElementById("install-app-button");

let deferredInstallPrompt = null;

function isAppInstalled() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true
    );
}

// -----------------------------
// Hamburger menu
// -----------------------------

function closeMenu() {
    siteHeader.classList.remove("menu-open");
    updateMenuState();
}

function updateMenuState() {
    const isOpen = siteHeader.classList.contains("menu-open");

    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute(
        "aria-label",
        isOpen ? "Close navigation" : "Open navigation"
    );
}

menuButton.addEventListener("click", () => {
    siteHeader.classList.toggle("menu-open");
    updateMenuState();
});

document.addEventListener("click", (event) => {
    if (
        siteHeader.classList.contains("menu-open") &&
        !siteHeader.contains(event.target)
    ) {
        closeMenu();
    }
});

navigation.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
        closeMenu();
    }
});

document.addEventListener("keydown", (event) => {
    if (
        event.key === "Escape" &&
        siteHeader.classList.contains("menu-open")
    ) {
        closeMenu();
        menuButton.focus();
    }
});

// -----------------------------
// App installation
// -----------------------------

function showInstalledState() {
    installButton.disabled = true;
    installButton.innerHTML = `
        <span aria-hidden="true">✓</span>
        App Installed
    `;

    installButton.classList.add("is-installed");
}

function showInstallState() {
    installButton.disabled = false;
    installButton.innerHTML = `
        <span aria-hidden="true">↓</span>
        Install App
    `;

    installButton.classList.remove("is-installed");
}

// Detect if Sunlaya is already running as an installed app.
if (isAppInstalled()) {
    showInstalledState();
}

// Capture Chrome's native installation prompt.
window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();

    if (isAppInstalled()) {
        showInstalledState();
        return;
    }

    deferredInstallPrompt = event;
});

// Detect successful installation.
window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    showInstalledState();
});

// Recheck when the page becomes visible again.
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && isAppInstalled()) {
        showInstalledState();
    }
});

installButton.addEventListener("click", async () => {
    closeMenu();

    if (isAppInstalled()) {
        showInstalledState();
        return;
    }

    if (!deferredInstallPrompt) {
        showInstallInstructions();
        return;
    }

    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;

    await promptEvent.prompt();

    const choice = await promptEvent.userChoice;

    if (choice.outcome === "accepted") {
        // The browser accepted the installation request.
        // The appinstalled event will confirm completion.
        installButton.disabled = true;
        installButton.textContent = "Installation accepted";
    }
});

function showInstallInstructions() {
    const isIOS =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (
            navigator.platform === "MacIntel" &&
            navigator.maxTouchPoints > 1
        );

    if (isIOS) {
        alert(
            "To install Sunlaya:\n\n" +
            "1. Open this website in Safari.\n" +
            "2. Tap the Share button.\n" +
            "3. Select 'Add to Home Screen'."
        );

        return;
    }

    alert(
        "Sunlaya cannot be installed through this button right now.\n\n" +
        "Please check whether your browser offers 'Install app' " +
        "or 'Add to Home screen' in its menu."
    );
}

updateMenuState();

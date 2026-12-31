
let deferredInstallPrompt = null;
let appInstalled = isStandaloneMode();

function isStandaloneMode() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: minimal-ui)").matches ||
        window.navigator.standalone === true
    );
}

function notifyInstallStateChange() {
    window.dispatchEvent(
        new Event("sunlaya-install-state-change")
    );
}

// Capture native installation availability.
window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();

    deferredInstallPrompt = event;

    console.log("[PWA] Native installation is available.");

    notifyInstallStateChange();
});

// Detect installation during the current session.
window.addEventListener("appinstalled", () => {
    appInstalled = true;
    deferredInstallPrompt = null;

    console.log("[PWA] Sunlaya installed.");

    notifyInstallStateChange();
});

// Check whether Sunlaya is already installed,
// including when opened in a normal browser tab.
async function detectInstalledApp() {
    if (appInstalled) {
        return;
    }

    if (!navigator.getInstalledRelatedApps) {
        console.log(
            "[PWA] Installed-app detection is not supported."
        );
        return;
    }

    try {
        const installedApps =
            await navigator.getInstalledRelatedApps();

        appInstalled = installedApps.some(app =>
            app.platform === "webapp" &&
            app.url === new URL(
                "/manifest.json",
                window.location.origin
            ).href
        );

        console.log("[PWA] Installed:", appInstalled);

        if (appInstalled) {
            deferredInstallPrompt = null;
            notifyInstallStateChange();
        }
    } catch (error) {
        console.error(
            "[PWA] Unable to detect installed app:",
            error
        );
    }
}

// Run immediately when this module loads.
detectInstalledApp();

export function isAppInstalled() {
    return appInstalled || isStandaloneMode();
}

export function isNativeInstallAvailable() {
    return Boolean(deferredInstallPrompt);
}

export async function promptInstall() {
    if (isAppInstalled()) {
        return { outcome: "installed" };
    }

    if (!deferredInstallPrompt) {
        return { outcome: "unavailable" };
    }

    const installPrompt = deferredInstallPrompt;
    deferredInstallPrompt = null;

    try {
        await installPrompt.prompt();

        const choice = await installPrompt.userChoice;

        notifyInstallStateChange();

        return {
            outcome: choice.outcome
        };
    } catch (error) {
        console.error(
            "[PWA] Installation prompt failed:",
            error
        );

        notifyInstallStateChange();

        return {
            outcome: "error",
            error
        };
    }
}

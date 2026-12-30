
import { translations } from "./translations.js";

const STORAGE_KEY = "sunlaya_language";
const DEFAULT_LANGUAGE = "en";
const SUPPORTED_LANGUAGES = ["ml", "en"];

function getSavedLanguage() {
    try {
        const language = localStorage.getItem(STORAGE_KEY);

        return SUPPORTED_LANGUAGES.includes(language)
            ? language
            : DEFAULT_LANGUAGE;
    } catch {
        return DEFAULT_LANGUAGE;
    }
}

function getTranslation(key, language) {
    return translations[language]?.[key] ?? key;
}

function applyLanguage(container, language) {
    container.querySelectorAll("[data-i18n]").forEach(element => {
        const key = element.dataset.i18n;
        element.textContent = getTranslation(key, language);
    });

    container.querySelectorAll("[data-i18n-attr]").forEach(element => {
        const entries = element.dataset.i18nAttr.split(",");

        entries.forEach(entry => {
            const [attribute, key] = entry.split(":").map(value => value.trim());

            if (!attribute || !key) {
                return;
            }

            element.setAttribute(
                attribute,
                getTranslation(key, language)
            );
        });
    });

    const languageButton = container.querySelector("#language-toggle");

    if (languageButton) {
        languageButton.textContent =
            language === "ml" ? "മലയാളം" : "English";

        languageButton.setAttribute(
            "aria-label",
            language === "ml"
                ? "Switch to English"
                : "Switch to Malayalam"
        );
    }

    document.documentElement.lang = language;

    try {
        localStorage.setItem(STORAGE_KEY, language);
    } catch {
        // Language still works for the current page.
    }
}

export function initializeLanguage(container) {
    if (!container) {
        throw new Error("Language initialization requires a container.");
    }

    let currentLanguage = getSavedLanguage();

    applyLanguage(container, currentLanguage);

    const languageButton = container.querySelector("#language-toggle");

    if (!languageButton) {
        return () => {};
    }

    const controller = new AbortController();

    languageButton.addEventListener("click", () => {
        currentLanguage = currentLanguage === "ml" ? "en" : "ml";
        applyLanguage(container, currentLanguage);
    }, {
        signal: controller.signal
    });

    return function cleanupLanguage() {
        controller.abort();
    };
}

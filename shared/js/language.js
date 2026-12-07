import { translations } from "./translations.js";

const STORAGE_KEY = "sunlaya_language";

function getSavedLanguage() {
    const savedLanguage = localStorage.getItem(STORAGE_KEY);
    return savedLanguage === "en" ? "en" : "ml";
}

function getTranslation(key, language) {
    return translations[language]?.[key] ?? key;
}

function applyLanguage(language) {
    // Update HTML language attribute
    document.documentElement.lang = language;

    // Update all translated elements
    document.querySelectorAll("[data-i18n]").forEach(element => {
        const key = element.dataset.i18n;

        element.textContent = getTranslation(key, language);
    });

    // Update attributes such as page title and meta description
    document.querySelectorAll("[data-i18n-attr]").forEach(element => {
        const [attribute, key] = element.dataset.i18nAttr.split(":");

        element.setAttribute(
            attribute,
            getTranslation(key, language)
        );
    });

    // Update language selector label
    const languageButton = document.querySelector("#language-toggle");

    if (languageButton) {
         languageButton.textContent = language === "ml" ? "മലയാളം" : "English";

        languageButton.setAttribute(
            "aria-label",
            language === "en" ? "Switch to Malayalam" : "Switch to English"
        );
    }

    // Save preference
    localStorage.setItem(STORAGE_KEY, language);
}

function initLanguage() {
    const initialLanguage = getSavedLanguage();

    applyLanguage(initialLanguage);

    const languageButton = document.querySelector("#language-toggle");

    languageButton?.addEventListener("click", () => {
        const currentLanguage = document.documentElement.lang;
        const nextLanguage = currentLanguage === "en" ? "ml" : "en";

        applyLanguage(nextLanguage);
    });
}

initLanguage();
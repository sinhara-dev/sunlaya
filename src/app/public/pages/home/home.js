
const programs = [
    {
        title: "programStressTitle",
        description: "programStressDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M10 25C16 19 22 19 28 25C34 31 40 31 46 25" stroke="#718675" stroke-width="3" stroke-linecap="round"/>
                <path d="M10 35C16 29 22 29 28 35C34 41 40 41 46 35" stroke="#29483B" stroke-width="3" stroke-linecap="round"/>
                <path d="M32 10V17M32 47V54M17 12L21 18M43 46L47 52" stroke="#29483B" stroke-width="3" stroke-linecap="round"/>
                <circle cx="32" cy="32" r="25" stroke="#718675" stroke-width="2" opacity=".45"/>
            </svg>`
    },
    {
        title: "programFamilyTitle",
        description: "programFamilyDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <circle cx="32" cy="17" r="7" fill="#718675"/>
                <circle cx="15" cy="25" r="5" fill="#29483B"/>
                <circle cx="49" cy="25" r="5" fill="#29483B"/>
                <path d="M20 51C20 39 25 32 32 32C39 32 44 39 44 51" fill="#718675" opacity=".8"/>
                <path d="M4 49C4 40 8 34 15 34C19 34 22 36 24 40M60 49C60 40 56 34 49 34C45 34 42 36 40 40" stroke="#29483B" stroke-width="3" stroke-linecap="round"/>
                <path d="M26 52H38" stroke="#29483B" stroke-width="3" stroke-linecap="round"/>
            </svg>`
    },
    {
        title: "programFinancialTitle",
        description: "programFinancialDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <circle cx="25" cy="37" r="17" fill="#718675" opacity=".85"/>
                <circle cx="25" cy="37" r="11" stroke="#29483B" stroke-width="2.5"/>
                <path d="M25 29V45M30 32C28 29 21 29 20 33C19 37 30 36 30 41C30 45 23 46 20 42" stroke="#29483B" stroke-width="2" stroke-linecap="round"/>
                <path d="M35 27L48 14M38 14H48V24" stroke="#29483B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M39 35V50M47 29V50M55 22V50M36 53H58" stroke="#718675" stroke-width="3" stroke-linecap="round"/>
            </svg>`
    },
    {
        title: "programHealthTitle",
        description: "programHealthDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M32 52C24 45 12 36 12 25C12 15 24 10 32 21C40 10 52 15 52 25C52 36 40 45 32 52Z" fill="#718675"/>
                <path d="M13 32H23L28 23L35 41L40 32H51" stroke="#29483B" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
    },
    {
        title: "programCareerTitle",
        description: "programCareerDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <rect x="9" y="23" width="46" height="30" rx="4" stroke="#29483B" stroke-width="3"/>
                <path d="M23 23V17C23 14.8 24.8 13 27 13H37C39.2 13 41 14.8 41 17V23" stroke="#718675" stroke-width="3" stroke-linecap="round"/>
                <path d="M9 35H55M27 35V40H37V35" stroke="#29483B" stroke-width="3" stroke-linejoin="round"/>
                <path d="M22 18L27 13L32 18L37 13L42 18" stroke="#718675" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
    },
    {
        title: "programStudentTitle",
        description: "programStudentDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M7 23L32 11L57 23L32 35L7 23Z" fill="#718675"/>
                <path d="M17 28V40C17 44 24 49 32 49C40 49 47 44 47 40V28" stroke="#29483B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M57 23V39" stroke="#29483B" stroke-width="3" stroke-linecap="round"/>
                <circle cx="57" cy="43" r="3" fill="#29483B"/>
                <path d="M23 20L32 24L41 20" stroke="#29483B" stroke-width="2" stroke-linecap="round"/>
            </svg>`
    },
    {
        title: "programEmotionalTitle",
        description: "programEmotionalDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M32 9V55M17 17H47" stroke="#29483B" stroke-width="3" stroke-linecap="round"/>
                <path d="M17 17L8 36H26L17 17ZM47 17L38 36H56L47 17Z" fill="#718675"/>
                <path d="M8 36C9 43 25 43 26 36M38 36C39 43 55 43 56 36" stroke="#29483B" stroke-width="2" stroke-linecap="round"/>
                <path d="M22 55H42" stroke="#29483B" stroke-width="3" stroke-linecap="round"/>
                <circle cx="32" cy="17" r="4" fill="#718675"/>
            </svg>`
    },
    {
        title: "programLanguageTitle",
        description: "programLanguageDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M8 13H39C42 13 44 15 44 18V36C44 39 42 41 39 41H25L15 50V41H8C5 41 3 39 3 36V18C3 15 5 13 8 13Z" fill="#718675" opacity=".85"/>
                <path d="M24 23H35M24 30H35" stroke="#29483B" stroke-width="2.5" stroke-linecap="round"/>
                <path d="M34 28H54C57 28 59 30 59 33V46C59 49 57 51 54 51H49V57L41 51H34" fill="#F4F1E8" stroke="#29483B" stroke-width="2.5" stroke-linejoin="round"/>
                <path d="M40 38H52M40 44H49" stroke="#718675" stroke-width="2.5" stroke-linecap="round"/>
            </svg>`
    },
    {
        title: "programBusinessTitle",
        description: "programBusinessDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M9 53V28H23V53M23 53V17H41V53M41 53V35H55V53" fill="#718675" opacity=".65"/>
                <path d="M9 53V28H23V53M23 53V17H41V53M41 53V35H55V53" stroke="#29483B" stroke-width="2.8" stroke-linejoin="round"/>
                <path d="M28 24H36M28 31H36M28 38H36" stroke="#F4F1E8" stroke-width="2" stroke-linecap="round"/>
                <path d="M7 53H57M13 22L26 11L34 16L50 6M42 6H50V14" stroke="#29483B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
    },
    {
        title: "programSocialTitle",
        description: "programSocialDescription",
        icon: `
            <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M32 52C21 44 17 35 21 27C26 30 30 35 32 42C34 35 38 30 43 27C47 35 43 44 32 52Z" fill="#718675"/>
                <path d="M32 52C25 42 26 31 32 22C38 31 39 42 32 52Z" fill="#29483B"/>
                <path d="M32 22V9M23 17L18 12M41 17L46 12M15 53H49" stroke="#29483B" stroke-width="2.5" stroke-linecap="round"/>
            </svg>`
    }
];

function renderProgramCard(program) {
    return `
        <article class="program-card">
            <div class="program-icon">
                ${program.icon}
            </div>

            <div class="program-info">
                <h3 data-i18n="${program.title}"></h3>
                <p data-i18n="${program.description}"></p>

                <a href="/booking" class="text-link">
                    <span data-i18n="learnMore">Learn more</span>
                    <span aria-hidden="true">→</span>
                </a>
            </div>
        </article>
    `;
}

export function renderHome() {
    return `
        <main>
            <!-- Hero -->
            <section class="hero" id="home">
                <div class="hero-content">
                    <p class="eyebrow">
                        MIND POWER TRAINING CENTER
                    </p>

                    <div class="gold-line"></div>

                    <h1 data-i18n="journeyTowardsBetterYouTitle">
                        A journey towards<br>
                        a better you.
                    </h1>

                    <p
                        class="hero-subtitle"
                        data-i18n="journeyTowardsBetterYouDescription"
                    >
                        Discover your potential. Create positive change.
                    </p>

                    <a href="/booking" class="button button-primary">
                        Book a Session
                        <span aria-hidden="true">→</span>
                    </a>
                </div>

                <div class="hero-waves" aria-hidden="true">
                    <svg
                        viewBox="0 0 900 240"
                        preserveAspectRatio="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <path
                            d="M0 100 C180 40 310 180 470 150 C650 115 740 20 900 0 L900 240 L0 240 Z"
                            fill="#DCE4D3"
                            opacity="0.65"
                        />

                        <path
                            d="M0 145 C170 95 310 220 500 180 C680 145 760 75 900 50 L900 240 L0 240 Z"
                            fill="#C9D5C5"
                            opacity="0.55"
                        />

                        <path
                            d="M0 190 C200 155 330 230 520 205 C690 180 790 120 900 105 L900 240 L0 240 Z"
                            fill="#AEBFA9"
                            opacity="0.35"
                        />
                    </svg>
                </div>
            </section>

            <!-- Introduction -->
            <section class="intro-section" id="about">
                <div class="section-content">
                    <h2 data-i18n="calmerSpageToGroTitle">
                        A calmer space to grow.
                    </h2>

                    <p data-i18n="calmerSpageToGroDescription">
                        Personalized coaching and guidance for a more
                        balanced, fulfilling life.
                    </p>

                    <div class="gold-line"></div>
                </div>
            </section>

            <!-- Programs -->
            <section class="programs-section" id="programs">
                <div class="section-heading">
                    <h2 data-i18n="programsHeading">
                        Our Programs
                    </h2>

                    <p data-i18n="programsSubtitle">
                        Thoughtfully designed programs to support
                        your personal and professional growth.
                    </p>

                    <div class="gold-line"></div>
                </div>

                <div class="program-list">
                    ${programs.map(renderProgramCard).join("")}
                </div>
            </section>

            <!-- Booking call to action -->
            <section class="booking-section" id="booking">
                <div class="booking-content">
                    <p
                        class="eyebrow"
                        data-i18n="journeyBeginsHereHeading"
                    >
                        TAKE THE FIRST STEP
                    </p>

                    <h2 data-i18n="journeyBeginsHereTitle">
                        Your journey begins here.
                    </h2>

                    <p data-i18n="journeyBeginsHereDescription">
                        Take a step towards meaningful personal growth.
                    </p>

                    <a href="/booking" class="button button-light">
                        Explore Booking
                        <span aria-hidden="true">→</span>
                    </a>
                </div>
            </section>
        </main>
    `;
}

const ANIMATION_DISTANCE = 420;
const HEADER_COMPACT_THRESHOLD = 40;

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function easeInOut(value) {
    return value * value * (3 - 2 * value);
}


export function initializeHome(container) {
    const publicSite = container.querySelector("#public-site");
    const header = publicSite?.querySelector(".site-header");
    const logo = header?.querySelector(".logo");
    const source = publicSite?.querySelector(".hero .eyebrow");

    if (!publicSite || !header || !logo || !source) {
        return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    let animationFrame = null;

    const originalVisibility = source.style.visibility;

    const floating = source.cloneNode(true);

    floating.removeAttribute("id");
    floating.removeAttribute("data-i18n");
    floating.classList.add("eyebrow-floating");
    floating.setAttribute("aria-hidden", "true");

    publicSite.appendChild(floating);

    source.style.visibility = "hidden";

    const sourceStyles = window.getComputedStyle(source);

    floating.style.fontFamily = sourceStyles.fontFamily;
    floating.style.fontWeight = sourceStyles.fontWeight;
    floating.style.lineHeight = sourceStyles.lineHeight;
    floating.style.textTransform = sourceStyles.textTransform;
    floating.style.color = sourceStyles.color;
    floating.style.textAlign = "left";
    floating.style.margin = "0";
    floating.style.visibility = "visible";

    const originalFontSize = parseFloat(sourceStyles.fontSize) || 13;
    const originalLetterSpacing =
        parseFloat(sourceStyles.letterSpacing) || 0;

    const getCSSNumber = (name, fallback) => {
        const value = parseFloat(
            window.getComputedStyle(header).getPropertyValue(name)
        );

        return Number.isFinite(value) ? value : fallback;
    };

    const clamp = (value, min, max) =>
        Math.min(Math.max(value, min), max);

    const easeInOut = value =>
        value * value * (3 - 2 * value);

    function updateAnimation() {
        animationFrame = null;

        const scrollY = window.scrollY;

        const distance = getCSSNumber(
            "--scroll-collapse-distance",
            140
        );

        const progress = clamp(scrollY / distance, 0, 1);
        const eased = easeInOut(progress);

        const expandedHeader = getCSSNumber(
            "--header-expanded-height", 82
        );

        const collapsedHeader = getCSSNumber(
            "--header-collapsed-height", 68
        );

        const expandedLogo = getCSSNumber(
            "--logo-expanded-size", 42
        );

        const collapsedLogo = getCSSNumber(
            "--logo-collapsed-size", 36
        );

        const collapsedEyebrow = getCSSNumber(
            "--eyebrow-collapsed-size", 9
        );

        const collapsedSpacing = getCSSNumber(
            "--eyebrow-collapsed-spacing", 1
        );

        const expandedNavGap = getCSSNumber(
            "--nav-expanded-gap", 32
        );

        const collapsedNavGap = getCSSNumber(
            "--nav-collapsed-gap", 24
        );

        const expandedNavSize = getCSSNumber(
            "--nav-expanded-size", 14
        );

        const collapsedNavSize = getCSSNumber(
            "--nav-collapsed-size", 13
        );

        const interpolate = (start, end) =>
            start + (end - start) * eased;

        header.style.setProperty(
            "--header-height",
            `${interpolate(expandedHeader, collapsedHeader)}px`
        );

        header.style.setProperty(
            "--logo-size",
            `${interpolate(expandedLogo, collapsedLogo)}px`
        );

        header.style.setProperty(
            "--nav-gap",
            `${interpolate(expandedNavGap, collapsedNavGap)}px`
        );

        header.style.setProperty(
            "--nav-size",
            `${interpolate(expandedNavSize, collapsedNavSize)}px`
        );

        floating.style.fontSize =
            `${interpolate(originalFontSize, collapsedEyebrow)}px`;

        floating.style.letterSpacing =
            `${interpolate(originalLetterSpacing, collapsedSpacing)}px`;

        // Follow the original eyebrow as it scrolls naturally.
        const range = document.createRange();
        range.selectNodeContents(source);

        const sourceRect = range.getBoundingClientRect();
        const floatingRect = floating.getBoundingClientRect();
        const logoRect = logo.getBoundingClientRect();

        const startX =
            sourceRect.left +
            (sourceRect.width - floatingRect.width) / 2;

        const startY = sourceRect.top;

        const targetX = logoRect.left;

        // Keep the subtitle beneath the logo, with a little extra gap.
        const targetY = logoRect.bottom + 1;

        const x = interpolate(startX, targetX);
        const y = interpolate(startY, targetY);

        floating.style.transform =
            `translate3d(${x}px, ${y}px, 0)`;
    }

    function scheduleAnimation() {
        if (animationFrame !== null) {
            return;
        }

        animationFrame = requestAnimationFrame(updateAnimation);
    }

    window.addEventListener("scroll", scheduleAnimation, {
        passive: true,
        signal
    });

    window.addEventListener("resize", scheduleAnimation, {
        passive: true,
        signal
    });

    // Initial positioning.
    updateAnimation();

    // Recalculate after fonts finish loading.
    document.fonts?.ready.then(scheduleAnimation);

    return function cleanupHome() {
        controller.abort();

        if (animationFrame !== null) {
            cancelAnimationFrame(animationFrame);
        }

        floating.remove();

        source.style.visibility = originalVisibility;

        // Restore header styles changed by the animation.
        for (const property of [
            "--header-height",
            "--logo-size",
            "--nav-gap",
            "--nav-size"
        ]) {
            header.style.removeProperty(property);
        }
    };
}

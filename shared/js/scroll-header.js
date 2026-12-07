
const header = document.querySelector(".site-header");
const logo = document.querySelector(".site-header .logo");
const source = document.querySelector(".hero .eyebrow");

if (header && logo && source) {

    // Create a floating copy of the hero subtitle.
    const floating = source.cloneNode(true);

    floating.removeAttribute("id");
    floating.removeAttribute("data-i18n");

    floating.classList.add("eyebrow-floating");
    floating.setAttribute("aria-hidden", "true");

    document.body.appendChild(floating);

    // Keep the original element in the layout,
    // but hide its text to avoid displaying it twice.
    source.style.visibility = "hidden";

    const getCSSNumber = (name, fallback) => {
        const value = Number.parseFloat(
            getComputedStyle(header).getPropertyValue(name)
        );

        return Number.isFinite(value) ? value : fallback;
    };

    const clamp = (value, min, max) =>
        Math.min(Math.max(value, min), max);

    // Smooth interpolation: starts and ends gently.
    const easeInOut = (value) =>
        value * value * (3 - 2 * value);

    const sourceStyle = getComputedStyle(source);

    // Preserve the original subtitle's typography.
    floating.style.fontFamily = sourceStyle.fontFamily;
    floating.style.fontWeight = sourceStyle.fontWeight;
    floating.style.lineHeight = sourceStyle.lineHeight;
    floating.style.textTransform = sourceStyle.textTransform;
    floating.style.color = sourceStyle.color;

    const originalFontSize = Number.parseFloat(sourceStyle.fontSize);
    const originalLetterSpacing =
        Number.parseFloat(sourceStyle.letterSpacing) || 0;

    let animationFrame = null;

    function updateAnimation() {

        animationFrame = null;

        const distance = getCSSNumber(
            "--scroll-collapse-distance",
            140
        );

        // Raw scroll progress.
        const progress = clamp(
            window.scrollY / distance,
            0,
            1
        );

        // Smooth the movement.
        const eased = easeInOut(progress);

        // Read responsive dimensions from CSS.
        const expandedHeader = getCSSNumber(
            "--header-expanded-height",
            82
        );

        const collapsedHeader = getCSSNumber(
            "--header-collapsed-height",
            68
        );

        const expandedLogo = getCSSNumber(
            "--logo-expanded-size",
            42
        );

        const collapsedLogo = getCSSNumber(
            "--logo-collapsed-size",
            36
        );

        const collapsedEyebrow = getCSSNumber(
            "--eyebrow-collapsed-size",
            9
        );

        const collapsedSpacing = getCSSNumber(
            "--eyebrow-collapsed-spacing",
            1
        );

        const expandedNavGap = getCSSNumber(
            "--nav-expanded-gap",
            32
        );

        const collapsedNavGap = getCSSNumber(
            "--nav-collapsed-gap",
            24
        );

        const expandedNavSize = getCSSNumber(
            "--nav-expanded-size",
            14
        );

        const collapsedNavSize = getCSSNumber(
            "--nav-collapsed-size",
            13
        );

        // Interpolate header dimensions.
        const headerHeight =
            expandedHeader +
            (collapsedHeader - expandedHeader) * eased;

        const logoSize =
            expandedLogo +
            (collapsedLogo - expandedLogo) * eased;

        const navGap =
            expandedNavGap +
            (collapsedNavGap - expandedNavGap) * eased;

        const navSize =
            expandedNavSize +
            (collapsedNavSize - expandedNavSize) * eased;

        // Update CSS variables.
        header.style.setProperty(
            "--header-height",
            `${headerHeight}px`
        );

        header.style.setProperty(
            "--logo-size",
            `${logoSize}px`
        );

        header.style.setProperty(
            "--nav-gap",
            `${navGap}px`
        );

        header.style.setProperty(
            "--nav-size",
            `${navSize}px`
        );

        // Interpolate subtitle typography.
        const fontSize =
            originalFontSize +
            (collapsedEyebrow - originalFontSize) * eased;

        const letterSpacing =
            originalLetterSpacing +
            (collapsedSpacing - originalLetterSpacing) * eased;

        floating.style.fontSize = `${fontSize}px`;
        floating.style.letterSpacing = `${letterSpacing}px`;

        // Measure the original subtitle's actual text position.
        const range = document.createRange();
        range.selectNodeContents(source);

        const sourceRect = range.getBoundingClientRect();

        // Measure the floating copy after applying its font size.
        const floatingRect = floating.getBoundingClientRect();

        // Start centered over the original subtitle.
        const startX =
            sourceRect.left +
            (sourceRect.width - floatingRect.width) / 2;

        const startY = sourceRect.top;

        // Destination: directly beneath the logo.
        const logoRect = logo.getBoundingClientRect();

        const targetX = logoRect.left;
        const targetY = logoRect.bottom + 1;

        // Interpolate position.
        const x = startX + (targetX - startX) * eased;
        const y = startY + (targetY - startY) * eased;

        floating.style.transform =
            `translate3d(${x}px, ${y}px, 0)`;
    }

    function requestUpdate() {
        if (animationFrame !== null) return;

        animationFrame = requestAnimationFrame(updateAnimation);
    }

    // Initial positioning.
    updateAnimation();

    // Scroll and resize handling.
    window.addEventListener("scroll", requestUpdate, {
        passive: true
    });

    window.addEventListener("resize", requestUpdate);

    // Recalculate after web fonts finish loading.
    if (document.fonts?.ready) {
        document.fonts.ready.then(requestUpdate);
    }
}

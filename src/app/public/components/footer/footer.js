
export function renderFooter() {
    return `
        <footer class="site-footer">
            <a href="/#home" class="footer-logo">
                Sunlaya
            </a>

            <nav class="footer-links" aria-label="Footer navigation">
                <a href="/#home">Home</a>
                <a href="/#about">About</a>
                <a href="/#programs">Programs</a>
                <a href="/#booking">Contact</a>
            </nav>

            <p class="copyright">
                © ${new Date().getFullYear()} Sunlaya. All rights reserved.
            </p>
        </footer>
    `;
}

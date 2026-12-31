
export function renderMore() {
    return `
        <section class="tab-page more-page">
            <h1 class="tab-page-title">More</h1>
            <p class="tab-page-description">
                Additional options and navigation.
            </p>

            <div class="more-options">
                <a class="more-option" href="/?view=public">
                    <span class="more-option-icon">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.7"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path d="M3 9 12 2l9 7"/>
                            <path d="M5 10v10h14V10"/>
                            <path d="M9 20v-6h6v6"/>
                        </svg>
                    </span>

                    <span class="more-option-content">
                        <strong>Visit Website</strong>
                        <span>Explore the public Sunlaya website.</span>
                    </span>

                    <span class="more-option-arrow" aria-hidden="true">
                        →
                    </span>
                </a>
            </div>
        </section>
    `;
}

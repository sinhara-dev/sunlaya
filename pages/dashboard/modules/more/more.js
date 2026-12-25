import { initUsers } from "./users/users.js";
import { initTrainers } from "./trainers/trainers.js";
import { initProfile } from "./profile/profile.js";

export function initMore(container, currentUser, navigationOptions = {}) {

    if (!container || !currentUser) {
        return;
    }

    const { onNavigate, onBack } = navigationOptions;

    const optionGrid = container.querySelector("#more-option-grid");
    const detailView = container.querySelector("#more-detail-view");
    const detailTitle = container.querySelector("#more-detail-title");
    const detailSubtitle = container.querySelector("#more-detail-subtitle");
    const detailContent = container.querySelector("#more-detail-content");
    const backButton = container.querySelector("#more-back-button");

    const viewContainers = new Map();

    const options = [];

    if (currentUser.role === "ADMIN") {
        options.push({
            label: "User Management",
            description: "Manage staff accounts and access requests.",
            icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round-cog preview-icon"><path d="m14.305 19.53.923-.382"/><path d="m15.228 16.852-.923-.383"/><path d="m16.852 15.228-.383-.923"/><path d="m16.852 20.772-.383.924"/><path d="m19.148 15.228.383-.923"/><path d="m19.53 21.696-.382-.924"/><path d="M2 21a8 8 0 0 1 10.434-7.62"/><path d="m20.772 16.852.924-.383"/><path d="m20.772 19.148.924.383"/><circle cx="10" cy="8" r="5"/><circle cx="18" cy="18" r="3"/></svg>`,
            view: "users"
        });

        options.push({
            label: "Trainer Management",
            description: "Manage trainers and their availability.",
            icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-graduation-cap preview-icon"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>`,
            view: "trainers"
        });
    }

    options.push({
        label: "My Profile",
        description: "View your account information.",
        icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-user-round preview-icon"><path d="M17.925 20.056a6 6 0 0 0-11.851.001"/><circle cx="12" cy="11" r="4"/><circle cx="12" cy="12" r="10"/></svg>`,
        view: "profile"
    });

    options.push({
        label: "Visit Website",
        description: "Visit the Sunlaya public website.",
        icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe preview-icon"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
        external: true,
        url: "../../index.html?view=public"
    });

    renderOptions();

    function renderOptions() {

        optionGrid.innerHTML = options.map(option => `
            <button
                type="button"
                class="more-option-card"
                ${option.external
                ? `data-url="${option.url}"`
                : `data-action="${option.view}"`
            }
            >
                <span class="more-option-icon">
                    ${option.icon}
                </span>

                <span class="more-option-content">
                    <strong>${option.label}</strong>
                    <span>${option.description}</span>
                </span>

                <span class="more-option-arrow">
                    ${option.external ? "↗" : "→"}
                </span>
            </button>
        `).join("");
    }

    optionGrid.addEventListener("click", event => {

        const card = event.target.closest(".more-option-card");

        if (!card) {
            return;
        }

        const url = card.dataset.url;

        if (url) {
            window.location.href = url;
            return;
        }

        openView(card.dataset.action);
    });

    function openView(view, navigationOptions = {}) {

        const { fromHistory = false } = navigationOptions;

        const selectedOption = options.find(
            option => option.view === view
        );

        if (!selectedOption) {
            return;
        }

        detailTitle.textContent = selectedOption.label;
        detailSubtitle.textContent = selectedOption.description;

        optionGrid.style.display = "none";
        detailView.style.display = "block";

        let viewContainer = viewContainers.get(view);

        if (!viewContainer) {
            viewContainer = document.createElement("div");
            viewContainer.className = "more-view-content";

            detailContent.appendChild(viewContainer);
            viewContainers.set(view, viewContainer);

            if (view === "users") {
                initUsers(viewContainer);
            }

            if (view === "trainers") {
                initTrainers(viewContainer);
            }

            if (view === "profile") {
                initProfile(viewContainer, currentUser);
            }
        }

        viewContainers.forEach((element, key) => {
            element.style.display = key === view ? "block" : "none";
        });

        if (!fromHistory) {
            onNavigate?.(view);
        }
    }

    function showOptions() {

        detailView.style.display = "none";
        optionGrid.style.display = "grid";
    }

    backButton.addEventListener("click", () => {
        onBack?.();
    });

    return {
        restore(screen) {

            if (!screen || screen === "options") {
                showOptions();
                return;
            }

            openView(screen, {
                fromHistory: true
            });
        }
    };
}

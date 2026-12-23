export function initProfile(root, currentUser) {

    if (!root || !currentUser) {
        return;
    }

    render();

    function render() {

        const name = currentUser.name || "User";
        const email = currentUser.email || "—";
        const role = currentUser.role || "STAFF";

        const initials = name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(part => part.charAt(0).toUpperCase())
            .join("");

        root.innerHTML = `
            <div class="profile-module">

                <div class="profile-card">

                    <div class="profile-header">

                        <div class="profile-avatar">
                            ${escapeHtml(initials)}
                        </div>

                        <div class="profile-identity">
                            <h3>${escapeHtml(name)}</h3>
                            <p>${escapeHtml(email)}</p>

                            <span class="profile-role">
                                ${role === "ADMIN" ? "Admin" : "Staff"}
                            </span>
                        </div>

                    </div>

                    <div class="profile-details">

                        <h4>Account Details</h4>

                        <div class="profile-detail-row">
                            <span>Full name</span>
                            <strong>${escapeHtml(name)}</strong>
                        </div>

                        <div class="profile-detail-row">
                            <span>Email address</span>
                            <strong>${escapeHtml(email)}</strong>
                        </div>

                        <div class="profile-detail-row">
                            <span>Account role</span>
                            <strong>${role === "ADMIN" ? "Admin" : "Staff"}</strong>
                        </div>

                    </div>

                </div>

            </div>
        `;
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }
}
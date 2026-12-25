import {
    apiRequest,
    getSessionToken
} from "../../../../../shared/js/auth.js";

export function initUsers(root) {

    if (!root) return;

    let currentView = "staff";
    let staffMembers = [];
    let accessRequests = [];
    let searchQuery = "";
    let dataState = "loading";

    render();
    loadData();

    function render() {
        root.innerHTML = `
            <div class="users-module">

                <div class="users-summary-grid">

                    <div class="users-summary-card">
                        <span class="users-summary-label">
                            Active Staff
                        </span>
                        <strong id="users-active-count" class="loading-value">
                            <span class="skeleton skeleton-count"></span>
                        </strong>
                    </div>

                    <div class="users-summary-card">
                        <span class="users-summary-label">
                            Pending Requests
                        </span>
                        <strong id="users-pending-count" class="loading-value">
                            <span class="skeleton skeleton-count"></span>
                        </strong>
                    </div>

                </div>

                <div class="users-toolbar">

                    <div class="users-view-switch" role="tablist">

                        <button
                            type="button"
                            class="users-view-tab active"
                            data-users-view="staff"
                            role="tab"
                            aria-selected="true"
                        >
                            Staff Members
                        </button>

                        <button
                            type="button"
                            class="users-view-tab"
                            data-users-view="requests"
                            role="tab"
                            aria-selected="false"
                        >
                            Access Requests
                            <span
                                class="users-pending-indicator"
                                id="users-pending-indicator"
                                hidden
                            ></span>
                        </button>

                    </div>

                    <div class="users-search">
                        <span aria-hidden="true">⌕</span>
                        <input
                            type="search"
                            id="users-search"
                            placeholder="Search by name or email"
                            autocomplete="off"
                        >
                    </div>

                </div>

                <div
                    class="users-list-view"
                    id="users-staff-view"
                    role="tabpanel"
                >
                    <div class="users-card-grid" id="users-staff-list">
                        ${renderLoading("Loading staff members...")}
                    </div>
                </div>

                <div
                    class="users-list-view"
                    id="users-requests-view"
                    role="tabpanel"
                    hidden
                >
                    <div class="users-card-grid" id="users-requests-list">
                        ${renderLoading("Loading access requests...")}
                    </div>
                </div>

            </div>
        `;

        initializeEvents();
    }

    function renderLoading() {
        return `
            ${Array.from({ length: 3 }, () => `
                <article class="users-skeleton-card">
                    <div class="users-skeleton-top">
                        <span class="skeleton skeleton-avatar"></span>

                        <div class="users-skeleton-details">
                            <span class="skeleton skeleton-name"></span>
                            <span class="skeleton skeleton-email"></span>
                        </div>

                        <span class="skeleton skeleton-status"></span>
                    </div>

                    <div class="users-skeleton-meta">
                        <span class="skeleton skeleton-meta-label"></span>
                        <span class="skeleton skeleton-meta-value"></span>
                    </div>

                    <div class="users-skeleton-meta">
                        <span class="skeleton skeleton-meta-label"></span>
                        <span class="skeleton skeleton-meta-value"></span>
                    </div>

                    <div class="users-skeleton-actions">
                        <span class="skeleton skeleton-action"></span>
                    </div>
                </article>
            `).join("")}
        `;
    }

    function renderSummaryLoading() {
        root.querySelector("#users-active-count").innerHTML = `
            <span class="skeleton skeleton-count"></span>
        `;

        root.querySelector("#users-pending-count").innerHTML = `
            <span class="skeleton skeleton-count"></span>
        `;
    }

    function renderEmpty(message, description) {
        return `
            <div class="users-empty">
                <span class="users-empty-icon">◎</span>
                <strong>${message}</strong>
                <p>${description}</p>
            </div>
        `;
    }

    async function loadData() {
        dataState = "loading";

        const staffList = root.querySelector("#users-staff-list");
        const requestsList = root.querySelector("#users-requests-list");

        // Restore loading placeholders.
        staffList.innerHTML = renderLoading();
        requestsList.innerHTML = renderLoading();

        renderSummaryLoading();

        try {
            const response = await apiRequest({
                action: "getUserManagementData",
                token: getSessionToken()
            });

            if (!response.success) {
                throw new Error(
                    response.error?.message ||
                    "Unable to load user management data."
                );
            }

            const data = response.data || {};

            setData({
                staff: data.staff,
                requests: data.requests
            });

        } catch (error) {
            console.error("User management loading error:", error);

            dataState = "error";

            const errorHtml = `
                <div class="users-empty">
                    <span class="users-empty-icon">!</span>
                    <strong>Unable to load data</strong>
                    <p>${escapeHtml(error.message || "Something went wrong.")}</p>
                    <button
                        type="button"
                        class="users-action-button"
                        data-action="retry-load"
                    >
                        Try Again
                    </button>
                </div>
            `;

            staffList.innerHTML = errorHtml;
            requestsList.innerHTML = errorHtml;

            root.querySelector("#users-active-count").textContent = "—";
            root.querySelector("#users-pending-count").textContent = "—";
        }
    }

    function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function getFilteredItems(items) {
        if (!searchQuery) return items;

        const query = searchQuery.toLowerCase();

        return items.filter(item =>
            [item.name, item.email]
                .some(value =>
                    String(value || "").toLowerCase().includes(query)
                )
        );
    }

    function renderStaff() {
        if (dataState !== "loaded") return;

        const list = root.querySelector("#users-staff-list");
        const filtered = getFilteredItems(staffMembers);

        if (!filtered.length) {
            list.innerHTML = renderEmpty(
                searchQuery ? "No matching staff members" : "No staff members yet",
                searchQuery
                    ? "Try another name or email address."
                    : "Approved staff accounts will appear here."
            );
            return;
        }

        list.innerHTML = filtered.map(user => `
            <article class="users-staff-card">

                <div class="users-card-top">

                    <div class="users-user-info">
                        <span class="users-avatar">
                            ${escapeHtml(
            (user.name || "?").charAt(0).toUpperCase()
        )}
                        </span>

                        <div class="users-user-details">
                            <strong>${escapeHtml(user.name)}</strong>
                            <span>${escapeHtml(user.email)}</span>
                        </div>
                    </div>

                    <span class="users-status ${user.status === "ACTIVE" ? "active" : "inactive"}">
                        ${user.status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>

                </div>

                <div class="users-card-meta">
                    <span>Role</span>
                    <strong>Staff</strong>
                </div>

                <div class="users-card-meta">
                    <span>Added</span>
                    <strong>${escapeHtml(user.createdAt || "—")}</strong>
                </div>

                <div class="users-card-actions">

                    <button
                        type="button"
                        class="users-action-button"
                        data-action="toggle-status"
                        data-user-id="${escapeHtml(user.userId)}"
                        data-user-status="${escapeHtml(user.status)}"
                    >
                        ${user.status === "ACTIVE" ? "Deactivate" : "Activate"}
                    </button>

                    <button
                        type="button"
                        class="users-action-button users-delete-button"
                        data-action="delete-user"
                        data-user-id="${escapeHtml(user.userId)}"
                    >
                        Delete
                    </button>

                </div>

            </article>
        `).join("");
    }

    function renderRequests() {
        if (dataState !== "loaded") return;

        const list = root.querySelector("#users-requests-list");
        const filtered = getFilteredItems(accessRequests);

        if (!filtered.length) {
            list.innerHTML = renderEmpty(
                searchQuery ? "No matching requests" : "No pending requests",
                searchQuery
                    ? "Try another name or email address."
                    : "New staff access requests will appear here."
            );
            return;
        }

        list.innerHTML = filtered.map(request => `
            <article class="users-request-card">

                <div class="users-card-top">

                    <div class="users-user-info">
                        <span class="users-avatar">
                            ${escapeHtml(
            (request.name || "?").charAt(0).toUpperCase()
        )}
                        </span>

                        <div class="users-user-details">
                            <strong>${escapeHtml(request.name)}</strong>
                            <span>${escapeHtml(request.email)}</span>
                        </div>
                    </div>

                    <span class="users-status pending">
                        Pending
                    </span>

                </div>

                <div class="users-card-meta">
                    <span>Requested</span>
                    <strong>${escapeHtml(request.requestedAt || "—")}</strong>
                </div>

                <div class="users-card-actions">

                    <button
                        type="button"
                        class="users-action-button approve"
                        data-action="approve-request"
                        data-request-id="${escapeHtml(request.userId)}"
                    >
                        Approve
                    </button>

                    <button
                        type="button"
                        class="users-action-button reject"
                        data-action="reject-request"
                        data-request-id="${escapeHtml(request.userId)}"
                    >
                        Reject
                    </button>

                </div>

            </article>
        `).join("");
    }

    function updateSummary() {
        const activeCount = staffMembers.filter(
            user => user.status === "ACTIVE"
        ).length;

        const pendingCount = accessRequests.filter(
            request => request.status === "PENDING"
        ).length;

        root.querySelector("#users-active-count").textContent =
            activeCount;

        root.querySelector("#users-pending-count").textContent =
            pendingCount;

        const indicator = root.querySelector("#users-pending-indicator");

        indicator.hidden = pendingCount === 0;
    }

    function setView(view) {
        currentView = view;

        root.querySelectorAll(".users-view-tab").forEach(tab => {
            const active = tab.dataset.usersView === view

            tab.classList.toggle("active", active);
            tab.setAttribute("aria-selected", String(active));
        });

        root.querySelector("#users-staff-view").hidden =
            view !== "staff";

        root.querySelector("#users-requests-view").hidden =
            view !== "requests";

        searchQuery = "";
        root.querySelector("#users-search").value = "";

        renderStaff();
        renderRequests();
    }

    function initializeEvents() {

        root.querySelectorAll(".users-view-tab").forEach(tab => {
            tab.addEventListener("click", () => {
                setView(tab.dataset.usersView);
            });
        });

        root.querySelector("#users-search").addEventListener(
            "input",
            event => {
                searchQuery = event.target.value.trim();

                if (currentView === "staff") {
                    renderStaff();
                } else {
                    renderRequests();
                }
            }
        );

        root.querySelector(".users-module")
            .addEventListener("click", handleAction);
    }

    async function handleRejectRequest(button) {

        const email = button.dataset.requestId;

        if (!email) {
            alert("Unable to identify the access request.");
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to reject the access request from ${email}?`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Rejecting...";

        try {

            await apiRequest({
                action: "rejectStaffAccessRequest",
                token: getSessionToken(),
                email: email
            });

            await loadData();

        } catch (error) {

            console.error("Reject access request error:", error);

            alert(
                error.message ||
                "Unable to reject the access request. Please try again."
            );

            button.disabled = false;
            button.textContent = "Reject";
        }
    }

    async function handleApproveRequest(button) {

        const email = button.dataset.requestId;

        if (!email) {
            alert("Unable to identify the access request.");
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to approve the access request from ${email}?`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Approving...";

        try {

            await apiRequest({
                action: "approveStaffAccessRequest",
                token: getSessionToken(),
                email: email
            });

            await loadData();

        } catch (error) {

            console.error("Approve access request error:", error);

            alert(
                error.message ||
                "Unable to approve the access request. Please try again."
            );

            button.disabled = false;
            button.textContent = "Approve";
        }
    }

    async function handleDeactivateUser(button) {

        const email = button.dataset.userId;

        if (!email) {
            alert("Unable to identify the staff account.");
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to deactivate ${email}? They will no longer be able to access the Sunlaya dashboard.`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Deactivating...";

        try {

            await apiRequest({
                action: "updateStaffStatus",
                token: getSessionToken(),
                email: email,
                status: "INACTIVE"
            });

            await loadData();

        } catch (error) {

            console.error("Deactivate staff error:", error);

            alert(
                error.message ||
                "Unable to deactivate this staff account."
            );

            button.disabled = false;
            button.textContent = "Deactivate";
        }
    }

    async function handleActivateUser(button) {

        const email = button.dataset.userId;

        if (!email) {
            alert("Unable to identify the staff account.");
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to reactivate ${email}? They will regain access to the Sunlaya dashboard.`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Activating...";

        try {

            await apiRequest({
                action: "updateStaffStatus",
                token: getSessionToken(),
                email: email,
                status: "ACTIVE"
            });

            await loadData();

        } catch (error) {

            console.error("Activate staff error:", error);

            alert(
                error.message ||
                "Unable to activate this staff account."
            );

            button.disabled = false;
            button.textContent = "Activate";
        }
    }

    async function handleDeleteUser(button) {

        const email = button.dataset.userId;

        if (!email) {
            alert("Unable to identify the staff account.");
            return;
        }

        const confirmed = confirm(
            `PERMANENTLY DELETE ${email}?\n\nThis will remove the staff record from the Users sheet. This action cannot be undone.`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Deleting...";

        try {

            await apiRequest({
                action: "deleteStaffUser",
                token: getSessionToken(),
                email: email
            });

            await loadData();

        } catch (error) {

            console.error("Delete staff error:", error);

            alert(
                error.message ||
                "Unable to delete this staff account."
            );

            button.disabled = false;
            button.textContent = "Delete";
        }
    }

    function handleToggleStatus(button) {

        const status = button.dataset.userStatus;

        if (status === "ACTIVE") {
            handleDeactivateUser(button);
            return;
        }

        if (status === "INACTIVE") {
            handleActivateUser(button);
            return;
        }

        alert("Invalid staff account status.");
    }

    function handleAction(event) {

        const button = event.target.closest("[data-action]");

        if (!button) return;

        const action = button.dataset.action;

        switch (action) {

            case "retry-load":
                loadData();
                break;

            case "approve-request":
                handleApproveRequest(button);
                break;

            case "reject-request":
                handleRejectRequest(button);
                break;

            case "toggle-status":
                handleToggleStatus(button);
                break;

            case "delete-user":
                handleDeleteUser(button);
                break;
        }
    }

    function setData({
        staff = [],
        requests = []
    } = {}) {
        staffMembers = Array.isArray(staff) ? staff : [];
        accessRequests = Array.isArray(requests) ? requests : [];

        dataState = "loaded";

        renderStaff();
        renderRequests();
        updateSummary();
    }
}

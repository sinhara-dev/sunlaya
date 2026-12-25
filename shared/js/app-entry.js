import { getSessionToken } from "./auth.js";

const urlParams = new URLSearchParams(window.location.search);
const forcePublicView = urlParams.get("view") === "public";

if (!forcePublicView && getSessionToken()) {
    window.location.replace("./pages/dashboard/dashboard.html");
}
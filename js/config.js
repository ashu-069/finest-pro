// =========================================================
//            FinNest Global API Configuration
// =========================================================
(function () {
    const RENDER_BACKEND_URL = "https://finnest-backend.onrender.com/api";
    const LOCALHOST_BACKEND_URL = "http://localhost:5000/api";

    // Automatically switch between localhost during development
    // and your Render backend when deployed on Netlify or custom domains:
    const isLocalhost = typeof window !== "undefined" && Boolean(
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1" ||
        window.location.hostname === "" ||
        window.location.protocol === "file:"
    );

    const targetUrl = isLocalhost ? LOCALHOST_BACKEND_URL : RENDER_BACKEND_URL;

    // Expose globally to window object so all scripts can access it safely
    if (typeof window !== "undefined") {
        window.API_BASE_URL = targetUrl;
    }
})();

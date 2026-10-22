// =========================================================
//            FinNest Global API Configuration
// =========================================================
(function () {
    const isLocalhost = typeof window !== "undefined" && Boolean(
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1"
    );
    const isFile = typeof window !== "undefined" && window.location.protocol === "file:";

    let targetUrl;

    // 1. Allow explicit override via localStorage (for separate frontend-backend setups)
    const customUrl = typeof window !== "undefined" && window.localStorage ? localStorage.getItem("FINNEST_BACKEND_URL") : null;
    
    if (customUrl) {
        targetUrl = customUrl.replace(/\/+$/, "");
        if (!targetUrl.endsWith("/api")) targetUrl += "/api";
    } else if (isFile || (isLocalhost && window.location.port !== "5000")) {
        // 2. Opened via file:// or Live Server (e.g. port 5500/3000), target local Express backend on 5000
        targetUrl = "http://localhost:5000/api";
    } else if (typeof window !== "undefined" && window.location.origin && window.location.origin !== "null") {
        // 3. Deployed unified full-stack (Render, Vercel, Railway, Koyeb, custom domain) or on port 5000
        targetUrl = window.location.origin + "/api";
    } else {
        targetUrl = "http://localhost:5000/api";
    }

    // Expose globally to window object so all scripts can access it safely
    if (typeof window !== "undefined") {
        window.API_BASE_URL = targetUrl;
        // Google OAuth 2.0 Web Client ID for Google Identity Services
        window.GOOGLE_CLIENT_ID = window.GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com";
    }
})();


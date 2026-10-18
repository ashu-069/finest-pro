// ======================================
// FinNest Premium Authentication
// ======================================

// API Base URL - auto-resolves for both local split development and single-origin cloud deployment
var API_BASE_URL = (typeof window !== "undefined" && window.API_BASE_URL) || (
    typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && window.location.port !== "5000"
        ? "http://localhost:5000/api"
        : (typeof window !== "undefined" ? `${window.location.origin}/api` : "http://localhost:5000/api")
);

// Wait until page loads
document.addEventListener("DOMContentLoaded", () => {

    // ── Init EmailJS at page load (runs once) ──
    if (typeof emailjs !== "undefined") {
        emailjs.init("eZWDe5tV2S4bmDG_d");
    }

    // ======================================
    // Session Check & Remember Me Retrieval
    // ======================================
    // Check if the user already holds a valid JWT token
    const existingToken = localStorage.getItem("finNestToken");
    if (existingToken) {
        window.location.href = "dashboard.html";
        return;
    }

    const rememberCheckbox = document.getElementById("remember");
    const emailInput = document.getElementById("email");
    if (rememberCheckbox && emailInput) {
        const rememberedEmail = localStorage.getItem("finNestRememberedEmail");
        if (rememberedEmail) {
            emailInput.value = rememberedEmail;
            rememberCheckbox.checked = true;
        }
    }

    // ======================================
    // Cursor Glow
    // ======================================

    const glow = document.querySelector(".cursor-glow");

    document.addEventListener("mousemove", (e) => {

        if (glow) {
            glow.style.left = e.clientX + "px";
            glow.style.top = e.clientY + "px";
        }

    });


    // ======================================
    // Password Show / Hide
    // ======================================

    const password = document.getElementById("password");
    const toggle = document.getElementById("togglePassword");

    if (password && toggle) {

        toggle.addEventListener("click", () => {

            if (password.type === "password") {

                password.type = "text";

                toggle.innerHTML =
                    '<i class="fa-solid fa-eye-slash"></i>';

            } else {

                password.type = "password";

                toggle.innerHTML =
                    '<i class="fa-solid fa-eye"></i>';

            }

        });

    }


    // ======================================
    // Premium Card Tilt
    // ======================================

    const card = document.querySelector(".bank-card");

    if (card) {

        card.addEventListener("mousemove", (e) => {

            const rect = card.getBoundingClientRect();

            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const rotateX = -(y - rect.height / 2) / 15;
            const rotateY = (x - rect.width / 2) / 15;

            card.style.transform = `
                perspective(1200px)
                rotateX(${rotateX}deg)
                rotateY(${rotateY}deg)
                scale(1.03)
            `;

        });

        card.addEventListener("mouseleave", () => {

            card.style.transform = `
                perspective(1200px)
                rotateX(0deg)
                rotateY(0deg)
                scale(1)
            `;

        });

    }


    // ======================================
    // Balance Counter
    // ======================================

    const counter = document.getElementById("balanceCounter");

    if (counter) {

        let current = 0;
        const target = 124500;

        function updateCounter() {

            current += Math.ceil((target - current) / 18);

            counter.innerHTML =
                "₹" + current.toLocaleString("en-IN");

            if (current < target) {

                requestAnimationFrame(updateCounter);

            }

        }

        updateCounter();

    }


    // ======================================
    // Dynamic Card Name Update
    // ======================================

    const cardHolder = document.getElementById("cardHolderName");
    const regUser = JSON.parse(localStorage.getItem("finNestUser"));
    if (cardHolder && regUser && regUser.name) {
        cardHolder.innerText = regUser.name;
    }

    // ======================================
    // Confirm Password Show / Hide
    // ======================================

    const confirmPassword = document.getElementById("confirmPassword");
    const toggleConfirm = document.getElementById("toggleConfirmPassword");

    if (confirmPassword && toggleConfirm) {

        toggleConfirm.addEventListener("click", () => {

            if (confirmPassword.type === "password") {

                confirmPassword.type = "text";

                toggleConfirm.innerHTML =
                    '<i class="fa-solid fa-eye-slash"></i>';

            } else {

                confirmPassword.type = "password";

                toggleConfirm.innerHTML =
                    '<i class="fa-solid fa-eye"></i>';

            }

        });

    }

    // ======================================
    // Login Form
    // ======================================

    const form = document.getElementById("loginForm");

    function showLoginError(msg) {
        const errDiv = document.getElementById("loginError");
        const errMsg = document.getElementById("loginErrorMsg");
        if (errDiv && errMsg) {
            errMsg.textContent = msg;
            errDiv.style.display = "flex";
            // Hide after 4 seconds
            clearTimeout(errDiv._timer);
            errDiv._timer = setTimeout(() => { errDiv.style.display = "none"; }, 4000);
        }
    }

    if (form) {

        form.addEventListener("submit", async (e) => {

            e.preventDefault();

            const email = document.getElementById("email").value.trim();
            const pass  = document.getElementById("password").value.trim();

            if (email === "" || pass === "") {
                showLoginError("Please fill in both email and password.");
                return;
            }

            const submitBtn = document.getElementById("loginSubmitBtn");
            const originalBtnHtml = submitBtn ? submitBtn.innerHTML : "<span>Login Securely</span>";

            try {
                // Show loading state
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.style.opacity = "0.85";
                    submitBtn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Signing you in…</span>';
                }

                const res = await fetch(`${API_BASE_URL}/auth/login`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password: pass })
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.style.opacity = "1";
                        submitBtn.innerHTML = originalBtnHtml;
                    }
                    showLoginError(data.error || "Invalid email or password. Please try again.");
                    return;
                }

                // Store ONLY the JWT in localStorage
                localStorage.setItem("finNestToken", data.token);
                // Clean up any legacy localStorage records
                localStorage.removeItem("finNestSession");
                localStorage.removeItem("finNestUser");

                // Remember Me
                const rememberCheckbox = document.getElementById("remember");
                if (rememberCheckbox && rememberCheckbox.checked) {
                    localStorage.setItem("finNestRememberedEmail", email);
                } else {
                    localStorage.removeItem("finNestRememberedEmail");
                }

                // Show success state
                if (submitBtn) {
                    submitBtn.style.background = "linear-gradient(135deg,#059669,#10b981)";
                    submitBtn.innerHTML = "<span>✓ Login Successful!</span>";
                }

                const toast = document.getElementById("loginToast");
                if (toast) {
                    toast.classList.add("show");
                    setTimeout(() => { toast.classList.remove("show"); }, 2500);
                }

                setTimeout(() => { window.location.href = "dashboard.html"; }, 1000);

            } catch (networkErr) {
                console.error("Login Network Error:", networkErr);
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.style.opacity = "1";
                    submitBtn.innerHTML = originalBtnHtml;
                }
                showLoginError("Cannot connect to backend server. Please verify the API is running at " + API_BASE_URL);
            }

        });

    }

    // Quick Demo Login Button Handler (Preloaded Demo Account on Backend)
    const demoLoginBtn = document.getElementById("demoLoginBtn");
    if (demoLoginBtn) {
        demoLoginBtn.addEventListener("click", async () => {
            const emailField = document.getElementById("email");
            const passField = document.getElementById("password");
            if (emailField) emailField.value = "ashutosh@finnest.com";
            if (passField) passField.value = "admin123";

            const originalDemoHtml = demoLoginBtn.innerHTML;

            try {
                // Show loading state
                demoLoginBtn.disabled = true;
                demoLoginBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating Demo Account…';

                // Call backend demo login endpoint
                const res = await fetch(`${API_BASE_URL}/auth/demo`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" }
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    demoLoginBtn.disabled = false;
                    demoLoginBtn.innerHTML = originalDemoHtml;
                    showLoginError(data.error || "Demo login failed.");
                    return;
                }

                // Store ONLY the JWT in localStorage
                localStorage.setItem("finNestToken", data.token);
                localStorage.removeItem("finNestSession");
                localStorage.removeItem("finNestUser");

                demoLoginBtn.style.background = "linear-gradient(135deg,#059669,#10b981)";
                demoLoginBtn.style.color = "#fff";
                demoLoginBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Demo Sign-In Verified!';

                const toast = document.getElementById("loginToast");
                if (toast) {
                    toast.classList.add("show");
                }
                setTimeout(() => { window.location.href = "dashboard.html"; }, 1000);

            } catch (err) {
                console.error("Demo login error:", err);
                demoLoginBtn.disabled = false;
                demoLoginBtn.innerHTML = originalDemoHtml;
                showLoginError("Cannot connect to backend server at " + API_BASE_URL);
            }
        });
    }

    // ======================================
    // Register Form
    // ======================================

    const regForm = document.getElementById("registerForm");

    function showRegisterError(msg) {
        const errDiv = document.getElementById("registerError");
        const errMsg = document.getElementById("registerErrorMsg");
        if (errDiv && errMsg) {
            errMsg.textContent = msg;
            errDiv.style.display = "flex";
            clearTimeout(errDiv._timer);
            errDiv._timer = setTimeout(() => { errDiv.style.display = "none"; }, 4000);
        }
    }

    if (regForm) {

        regForm.addEventListener("submit", async (e) => {

            e.preventDefault();

            const fullname    = document.getElementById("fullname").value.trim();
            const email       = document.getElementById("email").value.trim();
            const pass        = document.getElementById("password").value.trim();
            const confirmPass = document.getElementById("confirmPassword").value.trim();

            if (fullname === "" || email === "" || pass === "" || confirmPass === "") {
                showRegisterError("Please fill in all fields.");
                return;
            }

            if (pass !== confirmPass) {
                showRegisterError("Passwords do not match — please check and retry.");
                return;
            }

            if (pass.length < 4) {
                showRegisterError("Password must be at least 4 characters long.");
                return;
            }

            const submitBtn = document.getElementById("registerSubmitBtn");
            const originalBtnHtml = submitBtn ? submitBtn.innerHTML : "<span>Create Account Securely</span>";

            try {
                // Show loading state
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.style.opacity = "0.85";
                    submitBtn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Creating Account…</span>';
                }

                const res = await fetch(`${API_BASE_URL}/auth/register`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: fullname, email, password: pass })
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.style.opacity = "1";
                        submitBtn.innerHTML = originalBtnHtml;
                    }
                    showRegisterError(data.error || "Registration failed. Please try again.");
                    return;
                }

                // Store ONLY the JWT in localStorage
                localStorage.setItem("finNestToken", data.token);
                localStorage.removeItem("finNestSession");
                localStorage.removeItem("finNestUser");

                // Show success state
                if (submitBtn) {
                    submitBtn.style.background = "linear-gradient(135deg,#059669,#10b981)";
                    submitBtn.innerHTML = "<span>✓ Account Created!</span>";
                }

                const toast = document.getElementById("registerToast");
                if (toast) {
                    toast.classList.add("show");
                    setTimeout(() => { toast.classList.remove("show"); }, 2500);
                }

                setTimeout(() => { window.location.href = "dashboard.html"; }, 1200);

            } catch (networkErr) {
                console.error("Register Network Error:", networkErr);
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.style.opacity = "1";
                    submitBtn.innerHTML = originalBtnHtml;
                }
                showRegisterError("Cannot connect to backend server at " + API_BASE_URL);
            }

        });

    }


    // ======================================
    // Floating Notification
    // ======================================

    const notifyText =
        document.querySelector(".notify-text p");

    if (notifyText) {

        const messages = [

            "+ ₹25,000 • Investment Added",

            "+ ₹4,800 • Salary Received",

            "+ ₹2,300 • Cashback",

            "- ₹750 • Netflix",

            "+ ₹15,000 • Mutual Fund"

        ];

        let index = 0;

        setInterval(() => {

            index++;

            if (index >= messages.length)
                index = 0;

            notifyText.innerHTML =
                messages[index];

        }, 3500);

    }

    // ======================================
    // Forgot Password Modal — EmailJS Reset
    // ======================================

    // ── EmailJS Configuration ──────────────────────────────────────────────
    // 1. Go to https://www.emailjs.com and create a FREE account
    // 2. Add a Gmail service → copy your Service ID below
    // 3. Create an Email Template with these variables:
    //       {{to_email}}  {{to_name}}  {{reset_link}}  {{expiry}}
    //    Subject: "Reset your FinNest password"
    //    Body example:
    //       Hi {{to_name}}, click the link below to reset your password:
    //       {{reset_link}}
    //       This link expires in {{expiry}}.
    // 4. Copy your Template ID and Public Key below
    // ──────────────────────────────────────────────────────────────────────
    const EMAILJS_CONFIG = {
        publicKey:  "eZWDe5tV2S4bmDG_d",
        serviceId:  "service_bdwf38o",
        templateId: "template_nw5l2sj",
    };

    const forgotLink      = document.getElementById("forgotPasswordLink");
    const forgotModal     = document.getElementById("forgotModal");
    const closeForgotModal = document.getElementById("closeForgotModal");
    const sendResetBtn    = document.getElementById("sendResetBtn");
    const sendResetBtnText = document.getElementById("sendResetBtnText");
    const resetFeedback   = document.getElementById("resetFeedback");

    // Open modal
    if (forgotLink && forgotModal) {
        forgotLink.addEventListener("click", (e) => {
            e.preventDefault();
            // Clear previous state
            if (resetFeedback) { resetFeedback.style.display = "none"; resetFeedback.innerHTML = ""; }
            const ri = document.getElementById("resetEmail");
            if (ri) ri.value = "";
            forgotModal.style.display = "flex";
        });
    }

    // Close modal
    if (closeForgotModal && forgotModal) {
        closeForgotModal.addEventListener("click", () => {
            forgotModal.style.display = "none";
        });
        forgotModal.addEventListener("click", (e) => {
            if (e.target === forgotModal) forgotModal.style.display = "none";
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && forgotModal.style.display === "flex") {
                forgotModal.style.display = "none";
            }
        });
    }

    // Helper: show feedback inside the modal
    function showResetFeedback(type, html) {
        if (!resetFeedback) return;
        // type: "success" | "error" | "loading"
        const styles = {
            success: { bg:"rgba(52,211,153,0.1)", border:"rgba(52,211,153,0.35)", color:"#6ee7b7" },
            error:   { bg:"rgba(248,113,113,0.1)", border:"rgba(248,113,113,0.35)", color:"#fca5a5" },
            loading: { bg:"rgba(96,165,250,0.1)",  border:"rgba(96,165,250,0.3)",  color:"#93c5fd" },
        };
        const s = styles[type] || styles.error;
        resetFeedback.style.cssText = `
            margin-top:18px; font-size:13px; display:flex; align-items:center; gap:10px;
            padding:13px 16px; border-radius:12px; font-family:'Poppins',sans-serif;
            background:${s.bg}; border:1px solid ${s.border}; color:${s.color};
        `;
        resetFeedback.innerHTML = html;
    }

    // Generate a cryptographically-safe token
    function generateToken() {
        const arr = new Uint8Array(32);
        window.crypto.getRandomValues(arr);
        return Array.from(arr).map(b => b.toString(16).padStart(2,"0")).join("");
    }

    // Send reset email via EmailJS
    if (sendResetBtn) {
        sendResetBtn.addEventListener("click", async () => {
            const emailInput = document.getElementById("resetEmail");
            const email = emailInput ? emailInput.value.trim() : "";

            // Validate email format
            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                showResetFeedback("error", "<i class='fa-solid fa-circle-xmark'></i>&nbsp; Please enter a valid email address.");
                return;
            }

            // Check if account exists via backend API or demo user
            let userFound = false;
            let recipientName = email.split("@")[0];

            try {
                const checkRes = await fetch(`${API_BASE_URL}/auth/check-email`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email })
                });
                const checkData = await checkRes.json();
                if (checkData.success) {
                    userFound = true;
                    if (checkData.name) recipientName = checkData.name;
                }
            } catch (netErr) {
                console.warn("Backend check-email offline, checking local fallback:", netErr);
            }

            // Fallback for demo user or local offline test
            if (!userFound) {
                if (email.toLowerCase() === "ashutosh@finnest.com") {
                    userFound = true;
                    recipientName = "Ashutosh Sharma";
                } else {
                    const storedUser = JSON.parse(localStorage.getItem("finNestUser") || "null");
                    if (storedUser && storedUser.email.toLowerCase() === email.toLowerCase()) {
                        userFound = true;
                        recipientName = storedUser.name || recipientName;
                    }
                }
            }

            if (!userFound) {
                showResetFeedback("error", "<i class='fa-solid fa-circle-xmark'></i>&nbsp; No FinNest account found with that email.");
                return;
            }

            // Check EmailJS is configured
            const isConfigured = (
                EMAILJS_CONFIG.publicKey  !== "YOUR_EMAILJS_PUBLIC_KEY"  &&
                EMAILJS_CONFIG.serviceId  !== "YOUR_EMAILJS_SERVICE_ID"  &&
                EMAILJS_CONFIG.templateId !== "YOUR_EMAILJS_TEMPLATE_ID"
            );

            // Generate token + store with 1-hour expiry
            const token   = generateToken();
            const expires = Date.now() + 60 * 60 * 1000; // 1 hour
            localStorage.setItem("finNestResetToken", JSON.stringify({ token, email, expires }));

            // Build the reset link (works for local files too)
            const baseURL   = window.location.href.replace(/\/[^/]*$/, "");
            const resetLink = `${baseURL}/reset-password.html?token=${token}`;

            // Show loading state
            sendResetBtn.disabled = true;
            sendResetBtn.style.opacity = "0.7";
            if (sendResetBtnText) sendResetBtnText.textContent = "Sending…";
            showResetFeedback("loading", "<i class='fa-solid fa-circle-notch fa-spin'></i>&nbsp; Sending reset link to your inbox…");

            if (!isConfigured) {
                // ── DEMO MODE: EmailJS not configured yet ──
                // Show the link in the modal so the user can test the flow
                setTimeout(() => {
                    sendResetBtn.disabled = false;
                    sendResetBtn.style.opacity = "1";
                    if (sendResetBtnText) sendResetBtnText.textContent = "Send Reset Link";
                    showResetFeedback("success",
                        `<div style="width:100%;">
                            <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
                                <i class='fa-solid fa-circle-check'></i>
                                <strong>Demo Mode — EmailJS not configured yet</strong>
                            </div>
                            <p style="font-size:12px;opacity:0.8;margin-bottom:10px;">
                                Configure EmailJS credentials in auth.js to send real emails.<br>
                                For now, use this link to test the reset flow:
                            </p>
                            <a href="${resetLink}" style="display:block;word-break:break-all;font-size:11px;color:#93c5fd;text-decoration:underline;margin-top:6px;">${resetLink}</a>
                        </div>`
                    );
                }, 1200);
                return;
            }

            // ── LIVE MODE: Send real email via EmailJS ──
            try {
                if (typeof emailjs === "undefined") throw new Error("EmailJS SDK not loaded. Check the script tag in login.html.");

                const result = await emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, {
                    // Send both variable names to match any template setup
                    email:      email,        // matches {{email}} in template
                    to_email:   email,        // matches {{to_email}} in template
                    to_name:    recipientName || email.split("@")[0],
                    reset_link: resetLink,
                    expiry:     "1 hour",
                    app_name:   "FinNest",
                });

                console.log("EmailJS success:", result);

                sendResetBtn.disabled = false;
                sendResetBtn.style.opacity = "1";
                if (sendResetBtnText) sendResetBtnText.textContent = "Send Reset Link";

                showResetFeedback("success",
                    `<div>
                        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
                            <i class='fa-solid fa-circle-check'></i>
                            <strong>Reset link sent!</strong>
                        </div>
                        <span style="font-size:12px;opacity:0.85;">
                            Check your inbox at <strong>${email}</strong><br>
                            Link expires in 1 hour. Check spam if not received.
                        </span>
                    </div>`
                );

            } catch (err) {
                console.error("EmailJS Error:", err);
                sendResetBtn.disabled = false;
                sendResetBtn.style.opacity = "1";
                if (sendResetBtnText) sendResetBtnText.textContent = "Send Reset Link";
                showResetFeedback("error",
                    `<div>
                        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                            <i class='fa-solid fa-circle-xmark'></i>
                            <strong>Failed to send email</strong>
                        </div>
                        <span style="font-size:12px;opacity:0.85;">Error: ${err.text || err.message || JSON.stringify(err)}</span>
                    </div>`
                );
            }
        });
    }

    // ======================================
    // Google Sign-In — Account Picker Modal
    // ======================================

    // Predefined demo Google accounts (feel like real saved accounts)
    const demoGoogleAccounts = [
        { name: "Ashutosh Pandey", email: "ashutosh.pandey@gmail.com", avatar: "AP" },
        { name: "Demo User", email: "demo.finnest@gmail.com", avatar: "DU" },
    ];

    // Pull any registered user too
    const googleRegUser = JSON.parse(localStorage.getItem("finNestUser"));
    if (googleRegUser && googleRegUser.email && googleRegUser.email.toLowerCase().includes("gmail")) {
        const alreadyIn = demoGoogleAccounts.some(a => a.email === googleRegUser.email);
        if (!alreadyIn) {
            const initials = googleRegUser.name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
            demoGoogleAccounts.unshift({ name: googleRegUser.name, email: googleRegUser.email, avatar: initials });
        }
    }

    function getNameFromEmail(email) {
        const local = email.split("@")[0];
        return local.split(/[._-]/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }

    async function googleSignInWith(name, email) {
        try {
            const res = await fetch(`${API_BASE_URL}/auth/google`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email })
            });

            const data = await res.json();

            if (!res.ok || !data.success) {
                showLoginError(data.error || "Google Sign-In failed.");
                return;
            }

            // Store ONLY the JWT in localStorage
            localStorage.setItem("finNestToken", data.token);
            localStorage.removeItem("finNestSession");
            localStorage.removeItem("finNestUser");

            // Show success toast
            const toast = document.createElement("div");
            toast.style.cssText = `
                position:fixed;bottom:30px;right:30px;z-index:99999;
                background:linear-gradient(135deg,#0d4a2e,#0a3820);
                border:1px solid rgba(52,211,153,0.4);color:#fff;padding:14px 22px;
                border-radius:14px;font-size:14px;font-weight:500;
                font-family:'Poppins',sans-serif;display:flex;align-items:center;gap:12px;
                box-shadow:0 8px 32px rgba(0,0,0,0.45);
                transform:translateY(80px);opacity:0;
                transition:transform 0.35s cubic-bezier(.175,.885,.32,1.275),opacity 0.3s ease;`;
            toast.innerHTML = `<i class="fa-brands fa-google" style="color:#34d399;font-size:18px;"></i>
                <span>Signed in as <strong>${name}</strong></span>`;
            document.body.appendChild(toast);
            setTimeout(() => { toast.style.transform = "translateY(0)"; toast.style.opacity = "1"; }, 10);
            setTimeout(() => { window.location.href = "dashboard.html"; }, 1400);

        } catch (err) {
            console.error("Google login error:", err);
            showLoginError("Could not connect to backend server at " + API_BASE_URL);
        }
    }

    function openGooglePicker() {
        // Remove old picker if exists
        const old = document.getElementById("googlePickerOverlay");
        if (old) old.remove();

        const avatarColors = ["#4285F4", "#EA4335", "#FBBC05", "#34A853", "#7C3AED", "#F59E0B"];

        let accountsHTML = demoGoogleAccounts.map((acc, i) => {
            const color = avatarColors[i % avatarColors.length];
            return `
            <div class="g-account-row" data-name="${acc.name}" data-email="${acc.email}" style="
                display:flex;align-items:center;gap:14px;padding:12px 16px;
                border-radius:10px;cursor:pointer;transition:background 0.15s;
                border:1px solid transparent;
            " onmouseenter="this.style.background='rgba(66,133,244,0.08)';this.style.borderColor='rgba(66,133,244,0.15)'"
              onmouseleave="this.style.background='transparent';this.style.borderColor='transparent'">
                <div style="
                    width:40px;height:40px;border-radius:50%;
                    background:${color};display:flex;align-items:center;justify-content:center;
                    font-size:15px;font-weight:700;color:white;flex-shrink:0;
                    font-family:'Poppins',sans-serif;
                ">${acc.avatar}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:14px;font-weight:600;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${acc.name}</div>
                    <div style="font-size:12px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${acc.email}</div>
                </div>
                <i class="fa-solid fa-chevron-right" style="color:#475569;font-size:12px;"></i>
            </div>`;
        }).join("");

        const overlay = document.createElement("div");
        overlay.id = "googlePickerOverlay";
        overlay.style.cssText = `
            position:fixed;inset:0;z-index:99998;
            background:rgba(0,0,0,0.60);backdrop-filter:blur(6px);
            display:flex;justify-content:center;align-items:center;
            animation:gpFadeIn 0.2s ease;
        `;

        overlay.innerHTML = `
            <style>
                @keyframes gpFadeIn { from{opacity:0} to{opacity:1} }
                @keyframes gpSlideUp { from{transform:translateY(20px) scale(0.97);opacity:0} to{transform:translateY(0) scale(1);opacity:1} }
                .g-email-input:focus { border-color:#4285F4 !important; box-shadow:0 0 0 3px rgba(66,133,244,0.15) !important; }
            </style>
            <div id="googlePickerCard" style="
                background:#0f1c2e;
                border:1px solid rgba(255,255,255,0.08);
                border-radius:20px;
                width:100%;max-width:400px;
                margin:20px;
                padding:28px 24px;
                box-shadow:0 24px 80px rgba(0,0,0,0.7);
                animation:gpSlideUp 0.3s cubic-bezier(.175,.885,.32,1.275);
                font-family:'Poppins',sans-serif;
            ">
                <!-- Google Logo + Header -->
                <div style="display:flex;flex-direction:column;align-items:center;margin-bottom:22px;">
                    <svg width="74" height="24" viewBox="0 0 74 24" style="margin-bottom:14px;">
                        <path d="M9.24 8.19v2.46h5.88c-.18 1.38-.64 2.39-1.34 3.1-.86.86-2.2 1.8-4.54 1.8-3.62 0-6.45-2.92-6.45-6.54s2.83-6.54 6.45-6.54c1.95 0 3.38.77 4.43 1.76L15.4 2.5C13.74.99 11.53 0 9.24 0 4.28 0 .11 4.04.11 9s4.17 9 9.13 9c2.68 0 4.7-.88 6.28-2.52 1.62-1.62 2.13-3.91 2.13-5.75 0-.57-.04-1.1-.13-1.54H9.24z" fill="#4285F4"/>
                        <path d="M25 6.19c-3.21 0-5.83 2.44-5.83 5.81 0 3.34 2.62 5.81 5.83 5.81s5.83-2.46 5.83-5.81c0-3.37-2.62-5.81-5.83-5.81zm0 9.33c-1.76 0-3.28-1.45-3.28-3.52 0-2.09 1.52-3.52 3.28-3.52s3.28 1.43 3.28 3.52c0 2.07-1.52 3.52-3.28 3.52z" fill="#EA4335"/>
                        <path d="M53.58 7.49h-.09c-.57-.68-1.67-1.3-3.06-1.3C47.53 6.19 45 8.72 45 12c0 3.26 2.53 5.81 5.43 5.81 1.39 0 2.49-.62 3.06-1.32h.09v.81c0 2.22-1.19 3.41-3.1 3.41-1.56 0-2.53-1.12-2.93-2.07l-2.22.92c.64 1.54 2.33 3.43 5.15 3.43 2.99 0 5.52-1.76 5.52-6.05V6.49h-2.42v1zm-2.93 8.03c-1.76 0-3.1-1.5-3.1-3.52 0-2.05 1.34-3.52 3.1-3.52 1.74 0 3.1 1.5 3.1 3.54-.01 2.03-1.36 3.5-3.1 3.5z" fill="#4285F4"/>
                        <path d="M38 6.19c-3.21 0-5.83 2.44-5.83 5.81 0 3.34 2.62 5.81 5.83 5.81s5.83-2.46 5.83-5.81c0-3.37-2.62-5.81-5.83-5.81zm0 9.33c-1.76 0-3.28-1.45-3.28-3.52 0-2.09 1.52-3.52 3.28-3.52s3.28 1.43 3.28 3.52c0 2.07-1.52 3.52-3.28 3.52z" fill="#FBBC05"/>
                        <path d="M58.29 0h2.55v17.46h-2.55z" fill="#34A853"/>
                        <path d="M65.29 14.56c-.77 0-1.32-.35-1.67-.99l4.6-1.9-.15-.39c-.28-.76-1.14-2.16-2.89-2.16-1.74 0-3.19 1.37-3.19 3.52 0 1.97 1.43 3.52 3.35 3.52 1.55 0 2.44-.95 2.81-1.5l-1.15-.77c-.38.57-.91.95-1.71.95zm-.11-4.32c.59 0 1.08.3 1.25.73l-3.07 1.27c-.04-2.2 1.55-2 1.82-2z" fill="#EA4335"/>
                    </svg>
                    <h3 style="font-size:20px;font-weight:700;color:white;margin-bottom:4px;">Sign in with Google</h3>
                    <p style="font-size:13px;color:#64748b;text-align:center;">to continue to <strong style="color:#60A5FA;">FinNest</strong></p>
                </div>

                <!-- Saved accounts -->
                <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:16px;">
                    ${accountsHTML}
                </div>

                <!-- Divider -->
                <div style="display:flex;align-items:center;gap:10px;margin:16px 0;">
                    <div style="flex:1;height:1px;background:rgba(255,255,255,0.07);"></div>
                    <span style="font-size:12px;color:#475569;">or use another account</span>
                    <div style="flex:1;height:1px;background:rgba(255,255,255,0.07);"></div>
                </div>

                <!-- Custom email input -->
                <div style="display:flex;flex-direction:column;gap:10px;">
                    <input id="gEmailInput" type="email" placeholder="Enter your Gmail address"
                        class="g-email-input"
                        style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);
                        border-radius:10px;color:white;padding:13px 16px;font-size:14px;
                        font-family:'Poppins',sans-serif;outline:none;width:100%;
                        transition:border-color 0.2s,box-shadow 0.2s;">
                    <button id="gContinueBtn" style="
                        background:linear-gradient(135deg,#4285F4,#2563EB);
                        border:none;border-radius:10px;color:white;font-weight:600;
                        font-size:14px;padding:13px;cursor:pointer;
                        font-family:'Poppins',sans-serif;
                        display:flex;align-items:center;justify-content:center;gap:8px;
                        transition:opacity 0.2s,transform 0.2s;">
                        <i class="fa-brands fa-google"></i> Continue with Google
                    </button>
                    <div id="gError" style="font-size:12px;color:#f87171;text-align:center;display:none;"></div>
                </div>

                <!-- Footer -->
                <p style="font-size:11px;color:#334155;text-align:center;margin-top:20px;line-height:1.6;">
                    By continuing, you agree to FinNest's
                    <span style="color:#4285F4;cursor:pointer;">Terms</span> &
                    <span style="color:#4285F4;cursor:pointer;">Privacy Policy</span>
                </p>

                <button id="gCloseBtn" style="
                    position:absolute;top:14px;right:16px;background:none;border:none;
                    color:#475569;font-size:20px;cursor:pointer;line-height:1;padding:4px;">
                    &times;
                </button>
            </div>
        `;

        // Make card position relative for close button
        document.body.appendChild(overlay);
        document.getElementById("googlePickerCard").style.position = "relative";

        // Close on overlay click or X
        document.getElementById("gCloseBtn").addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });

        // Account row clicks
        overlay.querySelectorAll(".g-account-row").forEach(row => {
            row.addEventListener("click", () => {
                const name = row.getAttribute("data-name");
                const email = row.getAttribute("data-email");
                showGoogleLoading(overlay, name, email);
            });
        });

        // Continue button
        document.getElementById("gContinueBtn").addEventListener("click", () => {
            const emailVal = document.getElementById("gEmailInput").value.trim();
            const gError = document.getElementById("gError");
            if (!emailVal || !emailVal.includes("@")) {
                gError.style.display = "block";
                gError.textContent = "Please enter a valid email address.";
                return;
            }
            gError.style.display = "none";
            const name = getNameFromEmail(emailVal);
            showGoogleLoading(overlay, name, emailVal);
        });

        // Escape to close
        const escHandler = (e) => { if (e.key === "Escape") { overlay.remove(); document.removeEventListener("keydown", escHandler); } };
        document.addEventListener("keydown", escHandler);
    }

    function showGoogleLoading(overlay, name, email) {
        const card = document.getElementById("googlePickerCard");
        card.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;gap:20px;padding:20px 0;">
                <div style="width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#4285F4,#7C3AED);
                    display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;color:white;
                    font-family:'Poppins',sans-serif;">
                    ${name.split(" ").map(w=>w[0]).join("").toUpperCase().slice(0,2)}
                </div>
                <div style="text-align:center;">
                    <div style="font-size:16px;font-weight:600;color:white;margin-bottom:4px;">${name}</div>
                    <div style="font-size:13px;color:#64748b;">${email}</div>
                </div>
                <!-- Animated loading bar -->
                <div style="width:100%;height:3px;background:rgba(255,255,255,0.06);border-radius:2px;overflow:hidden;">
                    <div id="gLoadBar" style="height:100%;background:linear-gradient(90deg,#4285F4,#34A853,#FBBC05,#EA4335);
                        border-radius:2px;animation:gLoadAnim 1.4s ease-in-out infinite;background-size:200% 100%;">
                    </div>
                </div>
                <style>
                    @keyframes gLoadAnim {
                        0%{background-position:200% 0}
                        100%{background-position:-200% 0}
                    }
                </style>
                <p style="font-size:13px;color:#64748b;">Signing you in securely…</p>
            </div>
        `;
        setTimeout(() => {
            overlay.remove();
            googleSignInWith(name, email);
        }, 1600);
    }

    // Hook up both login and register Google buttons
    const googleLoginBtn = document.getElementById("googleLoginBtn");
    const googleRegisterBtn = document.getElementById("googleRegisterBtn");
    if (googleLoginBtn) googleLoginBtn.addEventListener("click", openGooglePicker);
    if (googleRegisterBtn) googleRegisterBtn.addEventListener("click", openGooglePicker);

});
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
    // Forgot Password Modal — Secure Token-Based Reset
    // ======================================

    const forgotLink       = document.getElementById("forgotPasswordLink");
    const forgotModal      = document.getElementById("forgotModal");
    const closeForgotModal = document.getElementById("closeForgotModal");
    const sendResetBtn     = document.getElementById("sendResetBtn");
    const sendResetBtnText = document.getElementById("sendResetBtnText");
    const resetFeedback    = document.getElementById("resetFeedback");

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

    // Send reset email via backend API
    if (sendResetBtn) {
        sendResetBtn.addEventListener("click", async () => {
            const emailInput = document.getElementById("resetEmail");
            const email = emailInput ? emailInput.value.trim() : "";

            // Validate email format
            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                showResetFeedback("error", "<i class='fa-solid fa-circle-xmark'></i>&nbsp; Please enter a valid email address.");
                return;
            }

            // Show loading state
            sendResetBtn.disabled = true;
            sendResetBtn.style.opacity = "0.7";
            if (sendResetBtnText) sendResetBtnText.textContent = "Sending…";
            showResetFeedback("loading", "<i class='fa-solid fa-circle-notch fa-spin'></i>&nbsp; Sending reset link to your email…");

            try {
                const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email })
                });

                const data = await res.json();

                sendResetBtn.disabled = false;
                sendResetBtn.style.opacity = "1";
                if (sendResetBtnText) sendResetBtnText.textContent = "Send Reset Link";

                if (res.ok && data.success) {
                    showResetFeedback("success",
                        `<div>
                            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
                                <i class='fa-solid fa-circle-check'></i>
                                <strong>Request Sent</strong>
                            </div>
                            <span style="font-size:12px;opacity:0.85;">
                                ${data.message || "If an account exists, a reset link has been sent."}<br>
                                Link expires in 15 minutes. Check your spam folder if not received.
                            </span>
                        </div>`
                    );
                } else {
                    showResetFeedback("error",
                        `<div>
                            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                                <i class='fa-solid fa-circle-xmark'></i>
                                <strong>Request Failed</strong>
                            </div>
                            <span style="font-size:12px;opacity:0.85;">${data.error || "Unable to send reset email. Please try again."}</span>
                        </div>`
                    );
                }
            } catch (err) {
                console.error("Forgot password request failed:", err);
                sendResetBtn.disabled = false;
                sendResetBtn.style.opacity = "1";
                if (sendResetBtnText) sendResetBtnText.textContent = "Send Reset Link";
                showResetFeedback("error",
                    `<div>
                        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                            <i class='fa-solid fa-circle-xmark'></i>
                            <strong>Network Error</strong>
                        </div>
                        <span style="font-size:12px;opacity:0.85;">Unable to reach server. Please check your connection.</span>
                    </div>`
                );
            }
        });
    }

    // ======================================
    // Google Identity Services (GSI) Real Sign-In
    // ======================================

    function showAuthError(msg) {
        const loginErrDiv = document.getElementById("loginError");
        const loginErrMsg = document.getElementById("loginErrorMsg");
        const regErrDiv = document.getElementById("registerError");
        const regErrMsg = document.getElementById("registerErrorMsg");

        if (loginErrDiv && loginErrMsg) {
            loginErrMsg.textContent = msg;
            loginErrDiv.style.display = "flex";
            clearTimeout(loginErrDiv._timer);
            loginErrDiv._timer = setTimeout(() => { loginErrDiv.style.display = "none"; }, 4000);
        } else if (regErrDiv && regErrMsg) {
            regErrMsg.textContent = msg;
            regErrDiv.style.display = "flex";
            clearTimeout(regErrDiv._timer);
            regErrDiv._timer = setTimeout(() => { regErrDiv.style.display = "none"; }, 4000);
        } else {
            alert(msg);
        }
    }

    async function handleGoogleCredentialResponse(response) {
        if (!response || !response.credential) {
            showAuthError("Google Sign-In did not return valid credentials.");
            return;
        }

        try {
            const res = await fetch(`${API_BASE_URL}/auth/google`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idToken: response.credential })
            });

            const data = await res.json();

            if (!res.ok || !data.success) {
                showAuthError(data.error || "Google Sign-In failed.");
                return;
            }

            // Store ONLY the JWT in localStorage
            localStorage.setItem("finNestToken", data.token);
            localStorage.removeItem("finNestSession");
            localStorage.removeItem("finNestUser");

            // Show success toast
            const toast = document.getElementById("loginToast") || document.getElementById("registerToast");
            if (toast) {
                toast.classList.add("show");
            }
            setTimeout(() => { window.location.href = "dashboard.html"; }, 1000);

        } catch (err) {
            console.error("Google login error:", err);
            showAuthError("Could not connect to backend server at " + API_BASE_URL);
        }
    }

    function initGoogleSignIn() {
        const clientId = window.GOOGLE_CLIENT_ID;
        const container = document.getElementById("googleBtnContainer");

        if (!container) return;

        if (!clientId || clientId.includes("YOUR_GOOGLE_CLIENT_ID")) {
            console.warn("[FinNest] Google Client ID is not configured. Set GOOGLE_CLIENT_ID in js/config.js.");
            const fallbackBtn = document.getElementById("googleLoginBtn") || document.getElementById("googleRegisterBtn");
            if (fallbackBtn) {
                fallbackBtn.addEventListener("click", () => {
                    showAuthError("Google Sign-In is not configured yet. Please set GOOGLE_CLIENT_ID in js/config.js and backend .env.");
                });
            }
            return;
        }

        if (window.google && window.google.accounts && window.google.accounts.id) {
            google.accounts.id.initialize({
                client_id: clientId,
                callback: handleGoogleCredentialResponse,
                auto_select: false,
                cancel_on_tap_outside: true
            });

            container.innerHTML = "";
            google.accounts.id.renderButton(container, {
                theme: "filled_blue",
                size: "large",
                width: 340,
                text: "continue_with",
                shape: "rectangular"
            });
        }
    }

    // Initialize GSI once ready
    let gsiCheckCount = 0;
    const gsiInterval = setInterval(() => {
        gsiCheckCount++;
        if (window.google && window.google.accounts && window.google.accounts.id) {
            clearInterval(gsiInterval);
            initGoogleSignIn();
        } else if (gsiCheckCount > 30) {
            clearInterval(gsiInterval);
            initGoogleSignIn();
        }
    }, 100);

});
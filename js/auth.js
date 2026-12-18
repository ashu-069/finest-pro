// ======================================
// FinNest Premium Authentication
// ======================================

// API Base URL - auto-resolves for both local split development and single-origin cloud deployment
var API_BASE_URL = (typeof window !== "undefined" && window.API_BASE_URL) || (
    typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && window.location.port !== "5000"
        ? "http://localhost:5000/api"
        : (typeof window !== "undefined" ? `${window.location.origin}/api` : "http://localhost:5000/api")
);

/**
 * Shared HTML Sanitizer to prevent Cross-Site Scripting (XSS)
 * Escapes &, <, >, ", and '
 */
function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
if (typeof window !== "undefined") {
    window.escapeHtml = escapeHtml;
}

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

    // Dynamic Password Policy / Strength Hint on Registration
    const regPassInput = document.getElementById("password");
    const passHint = document.getElementById("passwordStrengthHint");
    if (regPassInput && passHint) {
        regPassInput.addEventListener("input", () => {
            const val = regPassInput.value;
            if (!val) {
                passHint.innerHTML = '<i class="fa-solid fa-shield-halved" style="color:#60A5FA;"></i> <span>Min 8 characters with at least 1 letter and 1 number</span>';
                passHint.style.color = "#94a3b8";
            } else if (/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(val)) {
                passHint.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#10b981;"></i> <span style="color:#10b981;">Password meets security requirements</span>';
            } else {
                passHint.innerHTML = '<i class="fa-solid fa-shield-halved" style="color:#f59e0b;"></i> <span style="color:#fbbf24;">Must contain at least 8 characters with letters & numbers</span>';
            }
        });
    }


    // ======================================
    // Premium 3D Metallic Card Tilt & Flip
    // ======================================

    const cardScene = document.querySelector(".bank-card-scene");
    const card = document.querySelector(".bank-card");

    if (cardScene && card) {
        let isFlipped = false;

        const applyInteractiveTransform = (rotateX, rotateY) => {
            const baseFlip = isFlipped ? 180 : 0;
            card.style.transform = `rotateZ(-5deg) rotateX(${rotateX}deg) rotateY(${baseFlip + rotateY}deg) scale(1.03)`;
        };

        cardScene.addEventListener("mousemove", (e) => {
            const rect = cardScene.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const pctX = Math.max(0, Math.min(100, (x / rect.width) * 100));
            const pctY = Math.max(0, Math.min(100, (y / rect.height) * 100));
            card.style.setProperty("--mx", `${pctX.toFixed(1)}%`);
            card.style.setProperty("--my", `${pctY.toFixed(1)}%`);

            const rotateX = -((y - rect.height / 2) / 14);
            const rotateY = (x - rect.width / 2) / 12;

            card.classList.add("is-interacting");
            applyInteractiveTransform(rotateX.toFixed(2), rotateY.toFixed(2));
        });

        cardScene.addEventListener("click", () => {
            isFlipped = !isFlipped;
            card.classList.add("is-interacting");
            applyInteractiveTransform(4, 0);
        });

        card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                isFlipped = !isFlipped;
                card.classList.add("is-interacting");
                applyInteractiveTransform(4, 0);
            }
        });

        cardScene.addEventListener("mouseleave", () => {
            isFlipped = false;
            card.classList.remove("is-interacting");
            card.style.transform = "";
            card.style.removeProperty("--mx");
            card.style.removeProperty("--my");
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

            counter.textContent =
                "₹" + current.toLocaleString("en-IN");

            if (current < target) {

                requestAnimationFrame(updateCounter);

            }

        }

        updateCounter();

    }


    // ======================================
    // Dynamic Card Holder Name Update (Front & Back)
    // ======================================

    const cardHolderEls = document.querySelectorAll(".card-holder-sync, #cardHolderName");
    const setCardHolderName = (rawName) => {
        const clean = (rawName || "").trim();
        const display = clean ? clean.toUpperCase() : "YOUR NAME";
        cardHolderEls.forEach(el => {
            el.textContent = display;
        });
    };

    let storedUserName = "";
    try {
        const regUser = JSON.parse(localStorage.getItem("finNestUser") || "null");
        if (regUser && regUser.name) {
            storedUserName = regUser.name;
        }
    } catch (_) {
        // Ignore malformed localStorage data
    }

    const fullnameInput = document.getElementById("fullname");
    const loginIdentifierInput = document.getElementById("email");

    if (storedUserName) {
        setCardHolderName(storedUserName);
    } else if (loginIdentifierInput && loginIdentifierInput.value.includes("@")) {
        const prefix = loginIdentifierInput.value.split("@")[0].replace(/[._-]+/g, " ").trim();
        if (prefix) setCardHolderName(prefix);
    }

    if (fullnameInput) {
        fullnameInput.addEventListener("input", () => {
            const val = fullnameInput.value.trim();
            setCardHolderName(val || storedUserName || "YOUR NAME");
        });
    } else if (loginIdentifierInput) {
        loginIdentifierInput.addEventListener("input", () => {
            const val = loginIdentifierInput.value.trim();
            if (!val) {
                setCardHolderName(storedUserName || "YOUR NAME");
            } else if (val.includes("@")) {
                const nameFromEmail = val.split("@")[0].replace(/[._-]+/g, " ").trim();
                setCardHolderName(nameFromEmail || storedUserName || "YOUR NAME");
            } else if (!/^\+?\d+$/.test(val)) {
                setCardHolderName(val);
            }
        });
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

            const identifier = document.getElementById("email").value.trim();
            const pass       = document.getElementById("password").value.trim();

            if (identifier === "" || pass === "") {
                showLoginError("Please fill in both email/phone and password.");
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
                    body: JSON.stringify({ identifier, email: identifier, password: pass })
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

                // Remember Me (stores the identifier)
                const rememberCheckbox = document.getElementById("remember");
                if (rememberCheckbox && rememberCheckbox.checked) {
                    localStorage.setItem("finNestRememberedEmail", identifier);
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
                    const span = toast.querySelector("span");
                    if (span) span.textContent = "Login Successful";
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

    // ======================================
    // SMS Code Login Controller
    // ======================================
    const toggleSmsLoginLink = document.getElementById("toggleSmsLoginLink");
    const backToPasswordLoginLink = document.getElementById("backToPasswordLoginLink");
    const smsLoginContainer = document.getElementById("smsLoginContainer");
    const smsLoginStep1 = document.getElementById("smsLoginStep1");
    const smsLoginStep2 = document.getElementById("smsLoginStep2");
    const smsPhoneForm = document.getElementById("smsPhoneForm");
    const smsLoginPhone = document.getElementById("smsLoginPhone");
    const sendSmsCodeBtn = document.getElementById("sendSmsCodeBtn");
    const smsPhoneError = document.getElementById("smsPhoneError");
    const smsPhoneErrorMsg = document.getElementById("smsPhoneErrorMsg");
    const smsLoginSentMsg = document.getElementById("smsLoginSentMsg");
    const smsOtpForm = document.getElementById("smsOtpForm");
    const smsLoginOtp = document.getElementById("smsLoginOtp");
    const verifySmsCodeBtn = document.getElementById("verifySmsCodeBtn");
    const smsOtpError = document.getElementById("smsOtpError");
    const smsOtpErrorMsg = document.getElementById("smsOtpErrorMsg");
    const resendSmsLoginBtn = document.getElementById("resendSmsLoginBtn");
    const changeSmsLoginPhoneLink = document.getElementById("changeSmsLoginPhoneLink");

    let currentSmsPhone = "";
    let smsResendCountdownTimer = null;
    let smsResendSeconds = 0;

    function hideSmsLoginErrors() {
        if (smsPhoneError) smsPhoneError.style.display = "none";
        if (smsOtpError) smsOtpError.style.display = "none";
    }

    function showSmsStep1Error(msg) {
        if (smsPhoneError && smsPhoneErrorMsg) {
            smsPhoneErrorMsg.textContent = msg;
            smsPhoneError.style.display = "flex";
        }
    }

    function showSmsStep2Error(msg) {
        if (smsOtpError && smsOtpErrorMsg) {
            smsOtpErrorMsg.textContent = msg;
            smsOtpError.style.display = "flex";
        }
    }

    function startSmsResendTimer(seconds = 60) {
        clearInterval(smsResendCountdownTimer);
        smsResendSeconds = seconds;
        if (resendSmsLoginBtn) {
            resendSmsLoginBtn.disabled = true;
            resendSmsLoginBtn.textContent = `Resend code (${smsResendSeconds}s)`;
        }
        smsResendCountdownTimer = setInterval(() => {
            smsResendSeconds--;
            if (smsResendSeconds <= 0) {
                clearInterval(smsResendCountdownTimer);
                if (resendSmsLoginBtn) {
                    resendSmsLoginBtn.disabled = false;
                    resendSmsLoginBtn.textContent = "Resend code";
                }
            } else if (resendSmsLoginBtn) {
                resendSmsLoginBtn.textContent = `Resend code (${smsResendSeconds}s)`;
            }
        }, 1000);
    }

    if (toggleSmsLoginLink && smsLoginContainer && form) {
        toggleSmsLoginLink.addEventListener("click", (e) => {
            e.preventDefault();
            form.style.display = "none";
            smsLoginContainer.style.display = "block";
            if (smsLoginStep1) smsLoginStep1.style.display = "block";
            if (smsLoginStep2) smsLoginStep2.style.display = "none";
            hideSmsLoginErrors();
            if (smsLoginPhone) {
                setTimeout(() => smsLoginPhone.focus(), 60);
            }
        });
    }

    if (backToPasswordLoginLink && smsLoginContainer && form) {
        backToPasswordLoginLink.addEventListener("click", (e) => {
            e.preventDefault();
            smsLoginContainer.style.display = "none";
            form.style.display = "block";
            hideSmsLoginErrors();
            clearInterval(smsResendCountdownTimer);
        });
    }

    if (changeSmsLoginPhoneLink && smsLoginStep1 && smsLoginStep2) {
        changeSmsLoginPhoneLink.addEventListener("click", (e) => {
            e.preventDefault();
            smsLoginStep2.style.display = "none";
            smsLoginStep1.style.display = "block";
            hideSmsLoginErrors();
            clearInterval(smsResendCountdownTimer);
            if (smsLoginPhone) {
                setTimeout(() => smsLoginPhone.focus(), 60);
            }
        });
    }

    // Step 1: Request SMS Login OTP
    if (smsPhoneForm) {
        smsPhoneForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            hideSmsLoginErrors();

            const rawPhone = smsLoginPhone ? smsLoginPhone.value.trim() : "";
            if (!rawPhone) {
                showSmsStep1Error("Please enter your phone number.");
                return;
            }

            let formattedPhone = rawPhone.replace(/[^\d+]/g, "");
            if (!formattedPhone.startsWith("+")) {
                if (formattedPhone.startsWith("91") && formattedPhone.length === 12) {
                    formattedPhone = "+" + formattedPhone;
                } else {
                    formattedPhone = "+91" + formattedPhone;
                }
            }

            if (formattedPhone.length < 11) {
                showSmsStep1Error("Please provide a valid 10-digit phone number.");
                return;
            }

            const origBtnHtml = sendSmsCodeBtn ? sendSmsCodeBtn.innerHTML : "<span>Send SMS Code</span>";
            if (sendSmsCodeBtn) {
                sendSmsCodeBtn.disabled = true;
                sendSmsCodeBtn.style.opacity = "0.85";
                sendSmsCodeBtn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Sending SMS…</span>';
            }

            try {
                const res = await fetch(`${API_BASE_URL}/auth/login/phone/start`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ phone: formattedPhone })
                });

                const data = await res.json();

                if (sendSmsCodeBtn) {
                    sendSmsCodeBtn.disabled = false;
                    sendSmsCodeBtn.style.opacity = "1";
                    sendSmsCodeBtn.innerHTML = origBtnHtml;
                }

                if (!res.ok || !data.success) {
                    showSmsStep1Error(data.error || "Unable to send verification code. Please try again.");
                    return;
                }

                currentSmsPhone = formattedPhone;
                if (smsLoginSentMsg) {
                    smsLoginSentMsg.textContent = "We sent a 6-digit code to " + formattedPhone;
                }

                if (smsLoginStep1) smsLoginStep1.style.display = "none";
                if (smsLoginStep2) smsLoginStep2.style.display = "block";
                if (smsLoginOtp) {
                    smsLoginOtp.value = "";
                    setTimeout(() => smsLoginOtp.focus(), 60);
                }

                startSmsResendTimer(60);

            } catch (err) {
                console.error("SMS login request error:", err);
                if (sendSmsCodeBtn) {
                    sendSmsCodeBtn.disabled = false;
                    sendSmsCodeBtn.style.opacity = "1";
                    sendSmsCodeBtn.innerHTML = origBtnHtml;
                }
                showSmsStep1Error("Cannot connect to server. Please verify your connection.");
            }
        });
    }

    // Step 2: Resend SMS OTP
    if (resendSmsLoginBtn) {
        resendSmsLoginBtn.addEventListener("click", async () => {
            if (resendSmsLoginBtn.disabled || !currentSmsPhone) return;

            hideSmsLoginErrors();
            resendSmsLoginBtn.disabled = true;
            resendSmsLoginBtn.textContent = "Resending…";

            try {
                const res = await fetch(`${API_BASE_URL}/auth/login/phone/start`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ phone: currentSmsPhone })
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    resendSmsLoginBtn.disabled = false;
                    resendSmsLoginBtn.textContent = "Resend code";
                    showSmsStep2Error(data.error || "Unable to resend code. Please try again.");
                    return;
                }

                startSmsResendTimer(60);

                const toast = document.getElementById("loginToast");
                if (toast) {
                    const span = toast.querySelector("span");
                    if (span) span.textContent = "SMS code resent successfully.";
                    toast.classList.add("show");
                    setTimeout(() => { toast.classList.remove("show"); }, 2500);
                }

            } catch (err) {
                console.error("SMS resend error:", err);
                resendSmsLoginBtn.disabled = false;
                resendSmsLoginBtn.textContent = "Resend code";
                showSmsStep2Error("Cannot connect to server.");
            }
        });
    }

    // Step 2: Verify SMS OTP and Issue JWT
    if (smsOtpForm) {
        smsOtpForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            hideSmsLoginErrors();

            const otp = smsLoginOtp ? smsLoginOtp.value.trim() : "";
            if (!/^\d{6}$/.test(otp)) {
                showSmsStep2Error("Please enter the complete 6-digit verification code.");
                return;
            }

            const origVerifyHtml = verifySmsCodeBtn ? verifySmsCodeBtn.innerHTML : "<span>Verify & Login</span>";
            if (verifySmsCodeBtn) {
                verifySmsCodeBtn.disabled = true;
                verifySmsCodeBtn.style.opacity = "0.85";
                verifySmsCodeBtn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Verifying Code…</span>';
            }

            try {
                const res = await fetch(`${API_BASE_URL}/auth/login/phone/verify`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ phone: currentSmsPhone, otp })
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    if (verifySmsCodeBtn) {
                        verifySmsCodeBtn.disabled = false;
                        verifySmsCodeBtn.style.opacity = "1";
                        verifySmsCodeBtn.innerHTML = origVerifyHtml;
                    }
                    showSmsStep2Error(data.error || "Invalid verification code. Please try again.");
                    return;
                }

                // Store token & clear legacy data
                localStorage.setItem("finNestToken", data.token);
                localStorage.removeItem("finNestSession");
                localStorage.removeItem("finNestUser");

                // Success UI
                if (verifySmsCodeBtn) {
                    verifySmsCodeBtn.style.background = "linear-gradient(135deg,#059669,#10b981)";
                    verifySmsCodeBtn.innerHTML = '<span><i class="fa-solid fa-circle-check"></i> Login Verified!</span>';
                }

                const toast = document.getElementById("loginToast");
                if (toast) {
                    const span = toast.querySelector("span");
                    if (span) span.textContent = data.message || "Login Successful";
                    toast.classList.add("show");
                    setTimeout(() => { toast.classList.remove("show"); }, 2500);
                }

                setTimeout(() => {
                    window.location.href = "dashboard.html";
                }, 1000);

            } catch (err) {
                console.error("SMS verify error:", err);
                if (verifySmsCodeBtn) {
                    verifySmsCodeBtn.disabled = false;
                    verifySmsCodeBtn.style.opacity = "1";
                    verifySmsCodeBtn.innerHTML = origVerifyHtml;
                }
                showSmsStep2Error("Cannot connect to server. Please verify your connection.");
            }
        });
    }

    // Quick Demo Login Button Handler (Preloaded Demo Account on Backend)
    const demoLoginBtn = document.getElementById("demoLoginBtn");
    if (demoLoginBtn) {
        demoLoginBtn.addEventListener("click", async () => {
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

    // ======================================
    // Multi-Step Registration Controller (Step 1 Details -> Step 2 Email OTP -> Step 3 Phone OTP)
    // ======================================

    const regForm = document.getElementById("registerForm");
    const stepEmailContainer = document.getElementById("stepEmailContainer");
    const stepPhoneContainer = document.getElementById("stepPhoneContainer");

    const emailVerifyForm = document.getElementById("emailVerifyForm");
    const phoneVerifyForm = document.getElementById("phoneVerifyForm");

    const emailOtpInput = document.getElementById("emailOtpInput");
    const phoneOtpInput = document.getElementById("phoneOtpInput");

    const verifyEmailBtn = document.getElementById("verifyEmailBtn");
    const verifyPhoneBtn = document.getElementById("verifyPhoneBtn");

    const resendEmailBtn = document.getElementById("resendEmailBtn");
    const resendPhoneBtn = document.getElementById("resendPhoneBtn");

    const changeEmailLink = document.getElementById("changeEmailLink");
    const changePhoneLink = document.getElementById("changePhoneLink");

    const emailStartOverBtn = document.getElementById("emailStartOverBtn");
    const phoneStartOverBtn = document.getElementById("phoneStartOverBtn");

    const emailOtpError = document.getElementById("emailOtpError");
    const emailOtpErrorMsg = document.getElementById("emailOtpErrorMsg");
    const phoneOtpError = document.getElementById("phoneOtpError");
    const phoneOtpErrorMsg = document.getElementById("phoneOtpErrorMsg");

    const emailRateLimitBanner = document.getElementById("emailRateLimitBanner");
    const emailRateLimitMsg = document.getElementById("emailRateLimitMsg");
    const phoneRateLimitBanner = document.getElementById("phoneRateLimitBanner");
    const phoneRateLimitMsg = document.getElementById("phoneRateLimitMsg");

    const stepIndicator1 = document.getElementById("stepIndicator1");
    const stepIndicator2 = document.getElementById("stepIndicator2");
    const stepIndicator3 = document.getElementById("stepIndicator3");
    const stepNum1 = document.getElementById("stepNum1");
    const stepNum2 = document.getElementById("stepNum2");
    const stepNum3 = document.getElementById("stepNum3");

    let currentPendingSignup = null; // { name, email, phone, password }
    let emailResendTimer = null;
    let emailCountdown = 0;
    let phoneResendTimer = null;
    let phoneCountdown = 0;

    function showRegisterError(msg) {
        const errDiv = document.getElementById("registerError");
        const errMsg = document.getElementById("registerErrorMsg");
        if (errDiv && errMsg) {
            errMsg.textContent = msg;
            errDiv.style.display = "flex";
            clearTimeout(errDiv._timer);
            errDiv._timer = setTimeout(() => { errDiv.style.display = "none"; }, 5000);
        }
    }

    function showOtpError(channel, msg, offerStartOver = false) {
        if (channel === "email") {
            if (emailOtpError && emailOtpErrorMsg) {
                emailOtpErrorMsg.textContent = msg;
                if (emailStartOverBtn) {
                    emailStartOverBtn.style.display = offerStartOver ? "inline-block" : "none";
                }
                emailOtpError.style.display = "flex";
            }
        } else if (channel === "phone") {
            if (phoneOtpError && phoneOtpErrorMsg) {
                phoneOtpErrorMsg.textContent = msg;
                if (phoneStartOverBtn) {
                    phoneStartOverBtn.style.display = offerStartOver ? "inline-block" : "none";
                }
                phoneOtpError.style.display = "flex";
            }
        }
    }

    function hideOtpErrors(channel) {
        if (channel === "email" || !channel) {
            if (emailOtpError) emailOtpError.style.display = "none";
            if (emailStartOverBtn) emailStartOverBtn.style.display = "none";
        }
        if (channel === "phone" || !channel) {
            if (phoneOtpError) phoneOtpError.style.display = "none";
            if (phoneStartOverBtn) phoneStartOverBtn.style.display = "none";
        }
    }

    function showRateLimitWarning(channel, msg) {
        if (channel === "email" && emailRateLimitBanner && emailRateLimitMsg) {
            emailRateLimitMsg.textContent = msg;
            emailRateLimitBanner.style.display = "flex";
        } else if (channel === "phone" && phoneRateLimitBanner && phoneRateLimitMsg) {
            phoneRateLimitMsg.textContent = msg;
            phoneRateLimitBanner.style.display = "flex";
        }
    }

    function hideRateLimitWarnings() {
        if (emailRateLimitBanner) emailRateLimitBanner.style.display = "none";
        if (phoneRateLimitBanner) phoneRateLimitBanner.style.display = "none";
    }

    function startResendTimer(channel, seconds = 60) {
        if (channel === "email") {
            clearInterval(emailResendTimer);
            emailCountdown = seconds;
            if (resendEmailBtn) {
                resendEmailBtn.disabled = true;
                resendEmailBtn.textContent = `Resend code (${emailCountdown}s)`;
            }
            emailResendTimer = setInterval(() => {
                emailCountdown--;
                if (emailCountdown <= 0) {
                    clearInterval(emailResendTimer);
                    if (resendEmailBtn) {
                        resendEmailBtn.disabled = false;
                        resendEmailBtn.textContent = "Resend code";
                    }
                } else if (resendEmailBtn) {
                    resendEmailBtn.textContent = `Resend code (${emailCountdown}s)`;
                }
            }, 1000);
        } else if (channel === "phone") {
            clearInterval(phoneResendTimer);
            phoneCountdown = seconds;
            if (resendPhoneBtn) {
                resendPhoneBtn.disabled = true;
                resendPhoneBtn.textContent = `Resend code (${phoneCountdown}s)`;
            }
            phoneResendTimer = setInterval(() => {
                phoneCountdown--;
                if (phoneCountdown <= 0) {
                    clearInterval(phoneResendTimer);
                    if (resendPhoneBtn) {
                        resendPhoneBtn.disabled = false;
                        resendPhoneBtn.textContent = "Resend code";
                    }
                } else if (resendPhoneBtn) {
                    resendPhoneBtn.textContent = `Resend code (${phoneCountdown}s)`;
                }
            }, 1000);
        }
    }

    function setSignupStep(step) {
        hideOtpErrors();
        hideRateLimitWarnings();

        if (step === 1) {
            if (regForm) regForm.style.display = "";
            if (stepEmailContainer) stepEmailContainer.style.display = "none";
            if (stepPhoneContainer) stepPhoneContainer.style.display = "none";

            if (stepIndicator1) {
                stepIndicator1.classList.add("active");
                stepIndicator1.classList.remove("completed");
            }
            if (stepNum1) stepNum1.textContent = "1";

            if (stepIndicator2) {
                stepIndicator2.classList.remove("active", "completed");
            }
            if (stepNum2) stepNum2.textContent = "2";

            if (stepIndicator3) {
                stepIndicator3.classList.remove("active", "completed");
            }
            if (stepNum3) stepNum3.textContent = "3";
        } else if (step === 2) {
            if (regForm) regForm.style.display = "none";
            if (stepEmailContainer) stepEmailContainer.style.display = "block";
            if (stepPhoneContainer) stepPhoneContainer.style.display = "none";

            if (stepIndicator1) {
                stepIndicator1.classList.remove("active");
                stepIndicator1.classList.add("completed");
            }
            if (stepNum1) stepNum1.textContent = "✓";

            if (stepIndicator2) {
                stepIndicator2.classList.add("active");
                stepIndicator2.classList.remove("completed");
            }
            if (stepNum2) stepNum2.textContent = "2";

            if (stepIndicator3) {
                stepIndicator3.classList.remove("active", "completed");
            }
            if (stepNum3) stepNum3.textContent = "3";

            const emailSentMsg = document.getElementById("emailSentMessage");
            if (emailSentMsg && currentPendingSignup) {
                emailSentMsg.textContent = "We sent a 6-digit code to " + currentPendingSignup.email;
            }

            if (emailOtpInput) {
                emailOtpInput.value = "";
                setTimeout(() => emailOtpInput.focus(), 60);
            }
        } else if (step === 3) {
            if (regForm) regForm.style.display = "none";
            if (stepEmailContainer) stepEmailContainer.style.display = "none";
            if (stepPhoneContainer) stepPhoneContainer.style.display = "block";

            if (stepIndicator1) {
                stepIndicator1.classList.remove("active");
                stepIndicator1.classList.add("completed");
            }
            if (stepNum1) stepNum1.textContent = "✓";

            if (stepIndicator2) {
                stepIndicator2.classList.remove("active");
                stepIndicator2.classList.add("completed");
            }
            if (stepNum2) stepNum2.textContent = "✓";

            if (stepIndicator3) {
                stepIndicator3.classList.add("active");
                stepIndicator3.classList.remove("completed");
            }
            if (stepNum3) stepNum3.textContent = "3";

            const phoneSentMsg = document.getElementById("phoneSentMessage");
            if (phoneSentMsg && currentPendingSignup) {
                phoneSentMsg.textContent = "We sent a 6-digit code to " + currentPendingSignup.phone;
            }

            if (phoneOtpInput) {
                phoneOtpInput.value = "";
                setTimeout(() => phoneOtpInput.focus(), 60);
            }
        }
    }

    function handleStartOver() {
        clearInterval(emailResendTimer);
        clearInterval(phoneResendTimer);
        emailCountdown = 0;
        phoneCountdown = 0;
        if (emailOtpInput) emailOtpInput.value = "";
        if (phoneOtpInput) phoneOtpInput.value = "";
        currentPendingSignup = null;
        setSignupStep(1);
        const emailInput = document.getElementById("email");
        if (emailInput) setTimeout(() => emailInput.focus(), 60);
    }

    function finishRegistration(token) {
        if (token) {
            localStorage.setItem("finNestToken", token);
        }
        localStorage.removeItem("finNestSession");
        localStorage.removeItem("finNestUser");

        if (verifyPhoneBtn) {
            verifyPhoneBtn.disabled = true;
            verifyPhoneBtn.style.background = "linear-gradient(135deg,#059669,#10b981)";
            verifyPhoneBtn.innerHTML = '<span><i class="fa-solid fa-circle-check"></i> Account Verified!</span>';
        } else if (verifyEmailBtn) {
            verifyEmailBtn.disabled = true;
            verifyEmailBtn.style.background = "linear-gradient(135deg,#059669,#10b981)";
            verifyEmailBtn.innerHTML = '<span><i class="fa-solid fa-circle-check"></i> Account Verified!</span>';
        }

        const toast = document.getElementById("registerToast");
        if (toast) {
            toast.classList.add("show");
        }

        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 1100);
    }

    // Step 1: Submit Details Form
    if (regForm) {
        regForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const fullname    = document.getElementById("fullname")?.value.trim() || "";
            const email       = document.getElementById("email")?.value.trim().toLowerCase() || "";
            const phoneInput  = document.getElementById("phone");
            const rawPhone    = phoneInput ? phoneInput.value.trim() : "";
            const pass        = document.getElementById("password")?.value.trim() || "";
            const confirmPass = document.getElementById("confirmPassword")?.value.trim() || "";
            const termsCheck  = document.getElementById("terms");

            if (!fullname || !email || !rawPhone || !pass || !confirmPass) {
                showRegisterError("Please fill in all fields (including phone number).");
                return;
            }

            if (termsCheck && !termsCheck.checked) {
                showRegisterError("Please accept the Terms & Conditions to proceed.");
                return;
            }

            if (pass !== confirmPass) {
                showRegisterError("Passwords do not match — please check and retry.");
                return;
            }

            const passwordPolicyRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
            if (!passwordPolicyRegex.test(pass)) {
                showRegisterError("Password must be at least 8 characters long and contain at least one letter and one number.");
                return;
            }

            // Normalize phone for +91 prefix default
            let formattedPhone = rawPhone.replace(/[^\d+]/g, "");
            if (!formattedPhone.startsWith("+")) {
                if (formattedPhone.startsWith("91") && formattedPhone.length === 12) {
                    formattedPhone = "+" + formattedPhone;
                } else {
                    formattedPhone = "+91" + formattedPhone;
                }
            }

            if (formattedPhone.length < 11) {
                showRegisterError("Please provide a valid 10-digit phone number.");
                return;
            }

            const submitBtn = document.getElementById("registerSubmitBtn");
            const originalBtnHtml = submitBtn ? submitBtn.innerHTML : "<span>Create Account Securely</span>";

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.style.opacity = "0.85";
                    submitBtn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Sending Email Code…</span>';
                }

                const res = await fetch(`${API_BASE_URL}/auth/register/start`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: fullname, email, phone: formattedPhone, password: pass })
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.style.opacity = "1";
                        submitBtn.innerHTML = originalBtnHtml;
                    }
                    showRegisterError(data.error || "Unable to start registration. Please check your details.");
                    return;
                }

                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.style.opacity = "1";
                    submitBtn.innerHTML = originalBtnHtml;
                }

                currentPendingSignup = {
                    name: fullname,
                    email,
                    phone: formattedPhone,
                    password: pass
                };

                // Move to Step 2 (Email OTP)
                setSignupStep(2);
                startResendTimer("email", 60);

            } catch (networkErr) {
                console.error("Register Start Error:", networkErr);
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.style.opacity = "1";
                    submitBtn.innerHTML = originalBtnHtml;
                }
                showRegisterError("Cannot connect to backend server. Please verify your connection.");
            }
        });
    }

    // Step 2: Submit Email OTP
    if (emailVerifyForm) {
        emailVerifyForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (!currentPendingSignup) {
                showOtpError("email", "Registration session lost. Please start over.", true);
                return;
            }

            const code = emailOtpInput ? emailOtpInput.value.trim() : "";
            if (!/^\d{6}$/.test(code)) {
                showOtpError("email", "Please enter the complete 6-digit verification code.");
                return;
            }

            hideOtpErrors("email");
            hideRateLimitWarnings();

            const originalBtnHtml = verifyEmailBtn ? verifyEmailBtn.innerHTML : "<span>Verify Email</span>";
            if (verifyEmailBtn) {
                verifyEmailBtn.disabled = true;
                verifyEmailBtn.style.opacity = "0.85";
                verifyEmailBtn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Verifying…</span>';
            }

            try {
                const res = await fetch(`${API_BASE_URL}/auth/register/verify-email`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: currentPendingSignup.email, otp: code })
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    if (verifyEmailBtn) {
                        verifyEmailBtn.disabled = false;
                        verifyEmailBtn.style.opacity = "1";
                        verifyEmailBtn.innerHTML = originalBtnHtml;
                    }
                    const isMaxOrExpired = /too many|expired|start again/i.test(data.error || "");
                    showOtpError("email", data.error || "Invalid verification code.", isMaxOrExpired);

                    const match = (data.error || "").match(/wait\s+(\d+)\s+second/i);
                    if (match) {
                        showRateLimitWarning("email", data.error);
                    }
                    return;
                }

                if (verifyEmailBtn) {
                    verifyEmailBtn.disabled = false;
                    verifyEmailBtn.style.opacity = "1";
                    verifyEmailBtn.innerHTML = originalBtnHtml;
                }

                if (data.next === "phone") {
                    setSignupStep(3);
                    startResendTimer("phone", 60);
                } else {
                    finishRegistration(data.token);
                }
            } catch (networkErr) {
                console.error("Verify Email Error:", networkErr);
                if (verifyEmailBtn) {
                    verifyEmailBtn.disabled = false;
                    verifyEmailBtn.style.opacity = "1";
                    verifyEmailBtn.innerHTML = originalBtnHtml;
                }
                showOtpError("email", "Network error. Please check your connection and retry.");
            }
        });
    }

    // Step 3: Submit Phone OTP
    if (phoneVerifyForm) {
        phoneVerifyForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (!currentPendingSignup) {
                showOtpError("phone", "Registration session lost. Please start over.", true);
                return;
            }

            const code = phoneOtpInput ? phoneOtpInput.value.trim() : "";
            if (!/^\d{6}$/.test(code)) {
                showOtpError("phone", "Please enter the complete 6-digit SMS code.");
                return;
            }

            hideOtpErrors("phone");
            hideRateLimitWarnings();

            const originalBtnHtml = verifyPhoneBtn ? verifyPhoneBtn.innerHTML : "<span>Verify & Create Account</span>";
            if (verifyPhoneBtn) {
                verifyPhoneBtn.disabled = true;
                verifyPhoneBtn.style.opacity = "0.85";
                verifyPhoneBtn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Verifying…</span>';
            }

            try {
                const res = await fetch(`${API_BASE_URL}/auth/register/verify-phone`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: currentPendingSignup.email, otp: code })
                });

                const data = await res.json();

                if (!res.ok || !data.success) {
                    if (verifyPhoneBtn) {
                        verifyPhoneBtn.disabled = false;
                        verifyPhoneBtn.style.opacity = "1";
                        verifyPhoneBtn.innerHTML = originalBtnHtml;
                    }
                    const isMaxOrExpired = /too many|expired|start again/i.test(data.error || "");
                    showOtpError("phone", data.error || "Invalid verification code.", isMaxOrExpired);

                    const match = (data.error || "").match(/wait\s+(\d+)\s+second/i);
                    if (match) {
                        showRateLimitWarning("phone", data.error);
                    }
                    return;
                }

                finishRegistration(data.token);

            } catch (networkErr) {
                console.error("Verify Phone Error:", networkErr);
                if (verifyPhoneBtn) {
                    verifyPhoneBtn.disabled = false;
                    verifyPhoneBtn.style.opacity = "1";
                    verifyPhoneBtn.innerHTML = originalBtnHtml;
                }
                showOtpError("phone", "Network error. Please check your connection and retry.");
            }
        });
    }

    // Resend Email OTP
    if (resendEmailBtn) {
        resendEmailBtn.addEventListener("click", async () => {
            if (emailCountdown > 0 || !currentPendingSignup) return;

            resendEmailBtn.disabled = true;
            resendEmailBtn.textContent = "Sending…";
            hideOtpErrors("email");
            hideRateLimitWarnings();

            try {
                const res = await fetch(`${API_BASE_URL}/auth/register/resend`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: currentPendingSignup.email, channel: "email" })
                });

                const data = await res.json();
                if (!res.ok || !data.success) {
                    resendEmailBtn.disabled = false;
                    resendEmailBtn.textContent = "Resend code";
                    const match = (data.error || "").match(/wait\s+(\d+)\s+second/i);
                    if (match) {
                        const waitSec = parseInt(match[1], 10);
                        showRateLimitWarning("email", data.error);
                        startResendTimer("email", waitSec);
                    } else {
                        showOtpError("email", data.error || "Failed to resend code.");
                    }
                    return;
                }

                startResendTimer("email", 60);
                if (emailOtpInput) emailOtpInput.value = "";
            } catch (err) {
                console.error("Resend email error:", err);
                resendEmailBtn.disabled = false;
                resendEmailBtn.textContent = "Resend code";
                showOtpError("email", "Network error while resending code.");
            }
        });
    }

    // Resend Phone OTP
    if (resendPhoneBtn) {
        resendPhoneBtn.addEventListener("click", async () => {
            if (phoneCountdown > 0 || !currentPendingSignup) return;

            resendPhoneBtn.disabled = true;
            resendPhoneBtn.textContent = "Sending…";
            hideOtpErrors("phone");
            hideRateLimitWarnings();

            try {
                const res = await fetch(`${API_BASE_URL}/auth/register/resend`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: currentPendingSignup.email, channel: "phone" })
                });

                const data = await res.json();
                if (!res.ok || !data.success) {
                    resendPhoneBtn.disabled = false;
                    resendPhoneBtn.textContent = "Resend code";
                    const match = (data.error || "").match(/wait\s+(\d+)\s+second/i);
                    if (match) {
                        const waitSec = parseInt(match[1], 10);
                        showRateLimitWarning("phone", data.error);
                        startResendTimer("phone", waitSec);
                    } else {
                        showOtpError("phone", data.error || "Failed to resend code.");
                    }
                    return;
                }

                startResendTimer("phone", 60);
                if (phoneOtpInput) phoneOtpInput.value = "";
            } catch (err) {
                console.error("Resend phone error:", err);
                resendPhoneBtn.disabled = false;
                resendPhoneBtn.textContent = "Resend code";
                showOtpError("phone", "Network error while resending code.");
            }
        });
    }

    // "Change email" link -> back to Step 1
    if (changeEmailLink) {
        changeEmailLink.addEventListener("click", (e) => {
            e.preventDefault();
            setSignupStep(1);
            const emailInput = document.getElementById("email");
            if (emailInput) setTimeout(() => emailInput.focus(), 60);
        });
    }

    // "Change phone number" link -> back to Step 1
    if (changePhoneLink) {
        changePhoneLink.addEventListener("click", (e) => {
            e.preventDefault();
            setSignupStep(1);
            const phoneInput = document.getElementById("phone");
            if (phoneInput) setTimeout(() => phoneInput.focus(), 60);
        });
    }

    // "Start over" buttons
    if (emailStartOverBtn) {
        emailStartOverBtn.addEventListener("click", handleStartOver);
    }
    if (phoneStartOverBtn) {
        phoneStartOverBtn.addEventListener("click", handleStartOver);
    }

    // Enter Key Submissions for OTP inputs
    if (emailOtpInput) {
        emailOtpInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                if (emailVerifyForm) {
                    if (typeof emailVerifyForm.requestSubmit === "function") {
                        emailVerifyForm.requestSubmit();
                    } else {
                        emailVerifyForm.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
                    }
                }
            }
        });
    }

    if (phoneOtpInput) {
        phoneOtpInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                if (phoneVerifyForm) {
                    if (typeof phoneVerifyForm.requestSubmit === "function") {
                        phoneVerifyForm.requestSubmit();
                    } else {
                        phoneVerifyForm.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
                    }
                }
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

            notifyText.textContent =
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
                                ${escapeHtml(data.message || "If an account exists, a reset link has been sent.")}<br>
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
                            <span style="font-size:12px;opacity:0.85;">${escapeHtml(data.error || "Unable to send reset email. Please try again.")}</span>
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

    // ======================================
    // Google Account Chooser & Demo Sandbox Fallback
    // ======================================

    const demoGoogleAccounts = [
        { name: "Demo User", email: "demo@finnest.app", avatar: "DU" },
        { name: "Demo Investor", email: "investor.demo@gmail.com", avatar: "DI" }
    ];

    function getNameFromEmail(email) {
        const local = (email || "User").split("@")[0];
        return local.split(/[._-]/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }

    async function googleSignInWith(name, email) {
        try {
            // Authenticate demo account to seed records and issue valid JWT
            const res = await fetch(`${API_BASE_URL}/auth/demo`, {
                method: "POST",
                headers: { "Content-Type": "application/json" }
            });

            const data = await res.json();

            if (!res.ok || !data.success || !data.token) {
                showAuthError("Demo authentication failed. Ensure backend API is running.");
                return;
            }

            const token = data.token;

            // Update user profile to match selected Google name & email
            try {
                await fetch(`${API_BASE_URL}/auth/profile`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    },
                    body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase() })
                });
            } catch (_) {
                // Non-fatal
            }

            // Store token in localStorage
            localStorage.setItem("finNestToken", token);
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
                <span>Signed in as <strong>${escapeHtml(name)}</strong></span>`;
            document.body.appendChild(toast);
            setTimeout(() => { toast.style.transform = "translateY(0)"; toast.style.opacity = "1"; }, 10);
            setTimeout(() => { window.location.href = "dashboard.html"; }, 1200);

        } catch (err) {
            console.error("Google sign-in error:", err);
            showAuthError("Could not connect to backend server at " + API_BASE_URL);
        }
    }

    function showGoogleLoading(overlay, name, email) {
        const card = document.getElementById("googlePickerCard");
        if (!card) return;
        const initials = (name || "User").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
        card.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;gap:18px;padding:16px 0;">
                <div style="width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#4285F4,#7C3AED);
                    display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;color:white;
                    font-family:'Poppins',sans-serif;">
                    ${escapeHtml(initials)}
                </div>
                <div style="text-align:center;">
                    <div style="font-size:15px;font-weight:600;color:white;margin-bottom:4px;">${escapeHtml(name)}</div>
                    <div style="font-size:13px;color:#64748b;">${escapeHtml(email)}</div>
                </div>
                <!-- Animated Google loading bar -->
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
        }, 1100);
    }

    function openGooglePicker() {
        const old = document.getElementById("googlePickerOverlay");
        if (old) old.remove();

        const avatarColors = ["#4285F4", "#EA4335", "#FBBC05", "#34A853", "#7C3AED"];

        const accountsHTML = demoGoogleAccounts.map((acc, i) => {
            const color = avatarColors[i % avatarColors.length];
            return `
            <div class="g-account-row" data-name="${escapeHtml(acc.name)}" data-email="${escapeHtml(acc.email)}" style="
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
                ">${escapeHtml(acc.avatar)}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:14px;font-weight:600;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(acc.name)}</div>
                    <div style="font-size:12px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(acc.email)}</div>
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
                position:relative;
            ">
                <!-- Google Logo + Header -->
                <div style="display:flex;flex-direction:column;align-items:center;margin-bottom:20px;">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
                        <svg width="24" height="24" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.89c2.27-2.09 3.655-5.18 3.655-9.15z"/>
                            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.89-3.05c-1.08.72-2.45 1.16-4.04 1.16-3.11 0-5.74-2.1-6.68-4.93H1.21v3.15C3.26 21.48 7.33 24 12 24z"/>
                            <path fill="#FBBC05" d="M5.32 14.27c-.24-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.58H1.21C.44 8.11 0 9.99 0 12s.44 3.89 1.21 5.42l4.11-3.15z"/>
                            <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.79l3.43-3.43C17.94 1.19 15.23 0 12 0 7.33 0 3.26 2.52 1.21 6.58l4.11 3.15c.94-2.83 3.57-4.96 6.68-4.96z"/>
                        </svg>
                        <span style="font-size:16px;font-weight:700;color:white;letter-spacing:-0.2px;">Google</span>
                    </div>
                    <h3 style="font-size:18px;font-weight:700;color:white;margin-bottom:4px;">Sign in with Google</h3>
                    <p style="font-size:12px;color:#64748b;text-align:center;">to continue to <strong style="color:#60A5FA;">FinNest</strong> (Sandbox Demo)</p>
                </div>

                <!-- Saved accounts -->
                <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:14px;">
                    ${accountsHTML}
                </div>

                <!-- Divider -->
                <div style="display:flex;align-items:center;gap:10px;margin:14px 0;">
                    <div style="flex:1;height:1px;background:rgba(255,255,255,0.07);"></div>
                    <span style="font-size:11px;color:#475569;">or use another account</span>
                    <div style="flex:1;height:1px;background:rgba(255,255,255,0.07);"></div>
                </div>

                <!-- Custom email input -->
                <div style="display:flex;flex-direction:column;gap:10px;">
                    <input id="gEmailInput" type="email" placeholder="Enter your Gmail address"
                        class="g-email-input"
                        style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);
                        border-radius:10px;color:white;padding:12px 14px;font-size:13px;
                        font-family:'Poppins',sans-serif;outline:none;width:100%;
                        transition:border-color 0.2s,box-shadow 0.2s;">
                    <button id="gContinueBtn" style="
                        background:linear-gradient(135deg,#4285F4,#2563EB);
                        border:none;border-radius:10px;color:white;font-weight:600;
                        font-size:13px;padding:12px;cursor:pointer;
                        font-family:'Poppins',sans-serif;
                        display:flex;align-items:center;justify-content:center;gap:8px;
                        transition:opacity 0.2s,transform 0.2s;">
                        <i class="fa-brands fa-google"></i> Continue with Google
                    </button>
                    <div id="gError" style="font-size:12px;color:#f87171;text-align:center;display:none;"></div>
                </div>

                <!-- Footer hint -->
                <p style="font-size:11px;color:#475569;text-align:center;margin-top:18px;line-height:1.5;">
                    💡 Set <code style="color:#60A5FA;">GOOGLE_CLIENT_ID</code> in <code style="color:#cbd5e1;">js/config.js</code> for live Google Cloud OAuth.
                </p>

                <button id="gCloseBtn" style="
                    position:absolute;top:14px;right:16px;background:none;border:none;
                    color:#475569;font-size:20px;cursor:pointer;line-height:1;padding:4px;">
                    &times;
                </button>
            </div>
        `;

        document.body.appendChild(overlay);

        document.getElementById("gCloseBtn").addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });

        overlay.querySelectorAll(".g-account-row").forEach(row => {
            row.addEventListener("click", () => {
                const name = row.getAttribute("data-name");
                const email = row.getAttribute("data-email");
                showGoogleLoading(overlay, name, email);
            });
        });

        document.getElementById("gContinueBtn").addEventListener("click", () => {
            const emailInput = document.getElementById("gEmailInput");
            const emailVal = emailInput ? emailInput.value.trim() : "";
            const gError = document.getElementById("gError");
            if (!emailVal || !emailVal.includes("@")) {
                if (gError) {
                    gError.style.display = "block";
                    gError.textContent = "Please enter a valid email address.";
                }
                return;
            }
            if (gError) gError.style.display = "none";
            const name = getNameFromEmail(emailVal);
            showGoogleLoading(overlay, name, emailVal);
        });

        const escHandler = (e) => {
            if (e.key === "Escape") {
                overlay.remove();
                document.removeEventListener("keydown", escHandler);
            }
        };
        document.addEventListener("keydown", escHandler);
    }

    let googleSignInInitialized = false;

    function initGoogleSignIn() {
        if (googleSignInInitialized) return;

        const clientId = window.GOOGLE_CLIENT_ID;
        const container = document.getElementById("googleBtnContainer");
        const fallbackBtn = document.getElementById("googleLoginBtn") || document.getElementById("googleRegisterBtn");

        const isRealClientConfigured = clientId && !clientId.includes("YOUR_GOOGLE_CLIENT_ID");

        if (isRealClientConfigured && window.google && window.google.accounts && window.google.accounts.id) {
            googleSignInInitialized = true;
            try {
                google.accounts.id.initialize({
                    client_id: clientId,
                    callback: handleGoogleCredentialResponse,
                    auto_select: false,
                    cancel_on_tap_outside: true
                });

                if (container) {
                    container.innerHTML = "";
                    google.accounts.id.renderButton(container, {
                        theme: "filled_blue",
                        size: "large",
                        width: 340,
                        text: "continue_with",
                        shape: "rectangular"
                    });
                }
                return;
            } catch (gsiErr) {
                console.warn("[FinNest] GSI initialization error, falling back to interactive demo picker:", gsiErr);
            }
        }

        // Demo / Sandbox interactive fallback
        googleSignInInitialized = true;
        if (fallbackBtn) {
            fallbackBtn.removeEventListener("click", openGooglePicker);
            fallbackBtn.addEventListener("click", openGooglePicker);
        }
    }

    // Initialize GSI once ready or fallback
    let gsiCheckCount = 0;
    const gsiInterval = setInterval(() => {
        gsiCheckCount++;
        const clientId = window.GOOGLE_CLIENT_ID;
        const isRealClientConfigured = clientId && !clientId.includes("YOUR_GOOGLE_CLIENT_ID");

        if (isRealClientConfigured && window.google && window.google.accounts && window.google.accounts.id) {
            clearInterval(gsiInterval);
            initGoogleSignIn();
        } else if (gsiCheckCount > 15 || !isRealClientConfigured) {
            clearInterval(gsiInterval);
            initGoogleSignIn();
        }
    }, 100);

});
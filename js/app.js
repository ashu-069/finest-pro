console.log("FinNest Loaded");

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

/* Cursor Glow */

const glow = document.querySelector(".cursor-glow");

if (glow) {
    document.addEventListener("mousemove", (e) => {

        glow.style.left = e.clientX + "px";

        glow.style.top = e.clientY + "px";

    });
}


/* Scroll Reveal */

const reveals = document.querySelectorAll(".reveal");

window.addEventListener("scroll", () => {

    reveals.forEach(card => {

        const top = card.getBoundingClientRect().top;

        const visible = window.innerHeight - 120;

        if (top < visible) {

            card.classList.add("active");

        }

    });

});
/* Animated Counter */

const counters = document.querySelectorAll(".counter");

counters.forEach(counter => {

    const updateCounter = () => {

        const target = Number(counter.dataset.target);

        const current = Number(counter.innerText);

        const increment = target / 100;

        if (current < target) {

            counter.innerText = Math.ceil(current + increment);

            setTimeout(updateCounter, 20);

        } else {

            counter.innerText = target;

        }

    };

    updateCounter();

});
const statCounters = document.querySelectorAll(".stat h2");

statCounters.forEach(counter => {

    const target = counter.innerText;

    const num = parseInt(target.replace(/\D/g, ""));

    if (isNaN(num) || num <= 0) return;

    const suffix = target.replace(/[0-9]/g, "");

    let current = 0;

    const step = num / 100;

    const update = () => {

        current += step;

        if (current < num) {

            counter.innerText = Math.floor(current) + suffix;

            requestAnimationFrame(update);

        } else {

            counter.innerText = target;

        }

    };

    update();

});
const dashboard = document.querySelector(".dashboard-preview");

if (dashboard) {

    dashboard.addEventListener("mousemove", (e) => {

        const rect = dashboard.getBoundingClientRect();

        const x = e.clientX - rect.left;

        const y = e.clientY - rect.top;

        dashboard.style.transform =

            `perspective(1200px)
rotateY(${(x - rect.width / 2) / 35}deg)
rotateX(${-(y - rect.height / 2) / 35}deg)`;

    });

    dashboard.addEventListener("mouseleave", () => {

        dashboard.style.transform =

            "perspective(1200px) rotateX(0) rotateY(0)";

    });

}

/* =============================================
   "View Report" Button on landing bento-card
   ============================================= */

const viewReportBtn = document.querySelector(".ai-box button");
if (viewReportBtn) {
    viewReportBtn.addEventListener("click", () => {
        // Scroll to the AI section
        const aiSection = document.getElementById("ai");
        if (aiSection) {
            aiSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        // Show a toast-style callout
        const toast = document.createElement("div");
        toast.style.cssText = `
            position: fixed; bottom: 30px; right: 30px; z-index: 9999;
            background: #FFFFFF;
            border: 1px solid rgba(15, 23, 42, 0.1);
            color: #0F172A; padding: 14px 22px; border-radius: 14px;
            font-size: 14px; font-weight: 500;
            font-family: 'Inter', 'Space Grotesk', sans-serif;
            display: flex; align-items: center; gap: 12px;
            box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
            transform: translateY(80px); opacity: 0;
            transition: transform 0.4s cubic-bezier(.175,.885,.32,1.275), opacity 0.3s ease;
        `;
        toast.innerHTML = `<i class="fa-solid fa-sparkles" style="color:#2563EB;font-size:16px;"></i>
            Full AI reports available after <a href="register.html" style="color:#2563EB;text-decoration:underline;font-weight:700;">signing up</a>!`;
        document.body.appendChild(toast);
        setTimeout(() => { toast.style.transform = "translateY(0)"; toast.style.opacity = "1"; }, 10);
        setTimeout(() => { toast.style.transform = "translateY(80px)"; toast.style.opacity = "0"; setTimeout(() => toast.remove(), 400); }, 4500);
    });
}

/* =============================================
   Navbar active link on scroll
   ============================================= */

const navLinks = document.querySelectorAll(".nav-links a");
const sections = document.querySelectorAll("section[id]");

window.addEventListener("scroll", () => {
    let current = "";
    sections.forEach(section => {
        const sectionTop = section.getBoundingClientRect().top;
        if (sectionTop <= 100) {
            current = section.getAttribute("id");
        }
    });
    navLinks.forEach(link => {
        link.classList.remove("active");
        if (link.getAttribute("href") === "#" + current || (current === "" && link.getAttribute("href") === "#")) {
            link.classList.add("active");
        }
    });
});

/* =============================================
   Watch Demo Modal
   ============================================= */

const watchDemoBtn = document.getElementById("watchDemoBtn");
const demoModal = document.getElementById("demoModal");
const closeDemoModal = document.getElementById("closeDemoModal");

function openModal(modal) {
    if (!modal) return;
    modal.style.display = "flex";
    setTimeout(() => { modal.style.opacity = "1"; }, 10);
}

function closeModal(modal) {
    if (!modal) return;
    modal.style.display = "none";
}

if (watchDemoBtn && demoModal) {
    watchDemoBtn.addEventListener("click", (e) => {
        e.preventDefault();
        openModal(demoModal);
    });
}
if (closeDemoModal && demoModal) {
    closeDemoModal.addEventListener("click", () => closeModal(demoModal));
    demoModal.addEventListener("click", (e) => { if (e.target === demoModal) closeModal(demoModal); });
}

/* =============================================
   Info Modal (Security, Privacy & Terms)
   ============================================= */

const infoModal = document.getElementById("infoModal");
const closeInfoModal = document.getElementById("closeInfoModal");
const infoModalTitle = document.getElementById("infoModalTitle");
const infoModalBody = document.getElementById("infoModalBody");

const infoContents = {
    linkPrivacyPolicy: {
        title: "Privacy Policy",
        body: `<p style="font-size:14px;color:#334155;line-height:1.7;margin-bottom:12px;">FinNest collects only the information needed to authenticate your account and synchronize your transactions, category budgets, and savings goals.</p><p style="font-size:13px;color:#64748B;line-height:1.6;">Your financial entries are scoped strictly to your authenticated profile and are never sold or shared with third-party advertisers.</p>`
    },
    linkTerms: {
        title: "Terms of Use",
        body: `<p style="font-size:14px;color:#334155;line-height:1.7;margin-bottom:12px;">FinNest provides personal cash-flow tracking, budget alerting, and automated insights for informational and personal planning purposes.</p><p style="font-size:13px;color:#64748B;line-height:1.6;">You retain full ownership of the transactions and budget configurations stored in your account and can export or reset your records at any time.</p>`
    },
    linkGDPR: {
        title: "Data Protection",
        body: `<p style="font-size:14px;color:#334155;line-height:1.7;margin-bottom:12px;">All account sessions are protected by signed JWT authentication, hashed password storage, and verified email/SMS one-time codes.</p><p style="font-size:13px;color:#64748B;line-height:1.6;">You can export your ledger as CSV or manage your contact credentials anytime from Account Settings.</p>`
    },
    linkPrivacy2: {
        title: "Privacy Policy",
        body: `<p style="font-size:14px;color:#334155;line-height:1.7;margin-bottom:12px;">FinNest collects only the information needed to authenticate your account and synchronize your transactions, category budgets, and savings goals.</p><p style="font-size:13px;color:#64748B;line-height:1.6;">Your financial entries are scoped strictly to your authenticated profile and are never sold or shared with third-party advertisers.</p>`
    },
    linkTerms2: {
        title: "Terms of Use",
        body: `<p style="font-size:14px;color:#334155;line-height:1.7;margin-bottom:12px;">FinNest provides personal cash-flow tracking, budget alerting, and automated insights for informational and personal planning purposes.</p><p style="font-size:13px;color:#64748B;line-height:1.6;">You retain full ownership of the transactions and budget configurations stored in your account and can export or reset your records at any time.</p>`
    },
    linkSecurityAudit: {
        title: "Security Overview",
        body: `<p style="font-size:14px;color:#334155;line-height:1.7;margin-bottom:12px;">FinNest secures account access with bcrypt password hashing, rate-limited OTP verification, and token-authenticated API routes.</p><p style="font-size:13px;color:#64748B;line-height:1.6;">Sensitive actions such as updating email, password, or removing a linked phone require re-verification of your current password.</p>`
    }
};

Object.keys(infoContents).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("click", (e) => {
        e.preventDefault();
        const content = infoContents[id];
        if (infoModalTitle) infoModalTitle.textContent = content.title;
        if (infoModalBody) infoModalBody.innerHTML = content.body || "";
        openModal(infoModal);
    });
});

if (closeInfoModal && infoModal) {
    closeInfoModal.addEventListener("click", () => closeModal(infoModal));
    infoModal.addEventListener("click", (e) => { if (e.target === infoModal) closeModal(infoModal); });
}

// Close any modal on Escape key
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        closeModal(demoModal);
        closeModal(infoModal);
    }
});

/* =============================================
   Landing Page Mobile Navigation Toggle
   ============================================= */
const landingNavToggle = document.getElementById("landingNavToggle");
const landingNavLinks = document.getElementById("landingNavLinks");

if (landingNavToggle && landingNavLinks) {
    landingNavToggle.addEventListener("click", () => {
        landingNavLinks.classList.toggle("open");
        const icon = landingNavToggle.querySelector("i");
        if (icon) {
            if (landingNavLinks.classList.contains("open")) {
                icon.className = "fa-solid fa-xmark";
            } else {
                icon.className = "fa-solid fa-bars";
            }
        }
    });

    // Close when clicking any nav link
    landingNavLinks.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            landingNavLinks.classList.remove("open");
            const icon = landingNavToggle.querySelector("i");
            if (icon) icon.className = "fa-solid fa-bars";
        });
    });
}

/* =============================================
   Seamless Dual-Buffer Canvas Video Crossfade
   ============================================= */
const bgCanvas = document.getElementById("bgVideoCanvas");
const videoA = document.getElementById("bgVideoA");
const videoB = document.getElementById("bgVideoB");

if (bgCanvas && videoA && videoB) {
    const ctx = bgCanvas.getContext("2d");
    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    videoA.muted = true;
    videoB.muted = true;

    const resizeCanvas = () => {
        bgCanvas.width = window.innerWidth;
        bgCanvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const drawCover = (source, sw, sh, alpha) => {
        if (!ctx || !sw || !sh || alpha <= 0) return;
        const cw = bgCanvas.width;
        const ch = bgCanvas.height;
        const scale = Math.max(cw / sw, ch / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        const dx = (cw - dw) / 2;
        const dy = (ch - dh) * 0.45;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(source, dx, dy, dw, dh);
        ctx.restore();
    };

    const posterImg = new Image();
    posterImg.src = "assets/hero-poster.jpg";

    if (prefersReducedMotion) {
        videoA.pause();
        videoB.pause();
        posterImg.onload = () => {
            ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
            drawCover(posterImg, posterImg.naturalWidth, posterImg.naturalHeight, 1);
        };
    } else {
        const CROSSFADE_SEC = 1.15;
        let activeVid = videoA;
        let standbyVid = videoB;
        let isCrossfading = false;
        let fadeStartTime = 0;

        const startPlay = (vid) => {
            const p = vid.play();
            if (p && typeof p.catch === "function") p.catch(() => {});
        };

        startPlay(activeVid);

        const tickCanvas = (now) => {
            ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

            if (!isCrossfading && activeVid.duration && isFinite(activeVid.duration)) {
                const remaining = activeVid.duration - activeVid.currentTime;
                if (remaining <= CROSSFADE_SEC && remaining > 0) {
                    isCrossfading = true;
                    fadeStartTime = now;
                    standbyVid.currentTime = 0;
                    startPlay(standbyVid);
                }
            }

            if (isCrossfading) {
                const progress = Math.min(1, (now - fadeStartTime) / (CROSSFADE_SEC * 1000));
                if (activeVid.readyState >= 2) {
                    drawCover(activeVid, activeVid.videoWidth, activeVid.videoHeight, 1 - progress);
                }
                if (standbyVid.readyState >= 2) {
                    drawCover(standbyVid, standbyVid.videoWidth, standbyVid.videoHeight, progress);
                }
                if (progress >= 1) {
                    const prevVid = activeVid;
                    activeVid = standbyVid;
                    standbyVid = prevVid;
                    prevVid.pause();
                    prevVid.currentTime = 0;
                    isCrossfading = false;
                }
            } else if (activeVid.readyState >= 2) {
                drawCover(activeVid, activeVid.videoWidth, activeVid.videoHeight, 1);
            } else if (posterImg.complete && posterImg.naturalWidth) {
                drawCover(posterImg, posterImg.naturalWidth, posterImg.naturalHeight, 1);
            }

            requestAnimationFrame(tickCanvas);
        };

        requestAnimationFrame(tickCanvas);
    }
}

// Register FinNest PWA Service Worker
if (typeof window !== "undefined" && "serviceWorker" in navigator && window.location.protocol !== "file:") {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
}

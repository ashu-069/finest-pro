console.log("FinNest Loaded");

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
            background: linear-gradient(135deg, #1e3a5f, #0f2744);
            border: 1px solid rgba(96,165,250,0.35);
            color: #fff; padding: 14px 22px; border-radius: 14px;
            font-size: 14px; font-weight: 500;
            font-family: 'Inter', 'Space Grotesk', sans-serif;
            display: flex; align-items: center; gap: 12px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.45);
            transform: translateY(80px); opacity: 0;
            transition: transform 0.4s cubic-bezier(.175,.885,.32,1.275), opacity 0.3s ease;
        `;
        toast.innerHTML = `<i class="fa-solid fa-sparkles" style="color:#60A5FA;font-size:16px;"></i>
            Full AI reports available after <a href="register.html" style="color:#22D3EE;text-decoration:none;font-weight:700;">signing up</a>!`;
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
   Info Modal (Educational Demo Notice)
   ============================================= */

const infoModal = document.getElementById("infoModal");
const closeInfoModal = document.getElementById("closeInfoModal");
const infoModalTitle = document.getElementById("infoModalTitle");
const infoModalBody = document.getElementById("infoModalBody");

// Short, honest message explaining that FinNest is an educational portfolio demo
const demoProjectNotice = `<div style="text-align: left; padding: 4px 0;">
    <p style="font-size: 16px; font-weight: 700; color: #fff; margin-bottom: 12px;">FinNest is a demo project built for learning.</p>
    <p style="font-size: 14px; color: rgba(255,255,255,0.7); line-height: 1.7; margin-bottom: 12px;">This application was created as an educational showcase to demonstrate responsive UI/UX, client-side budgeting state, and interactive Chart.js visualizations built with vanilla HTML, CSS, and JavaScript.</p>
    <p style="font-size: 13px; color: rgba(255,255,255,0.55); line-height: 1.6;">All financial records and settings remain stored strictly in your browser's local storage (localStorage). No personal data is transmitted to external servers or third parties.</p>
</div>`;

const infoContents = {
    linkPrivacyPolicy: {
        title: "🔒 Privacy Note",
        body: demoProjectNotice
    },
    linkTerms: {
        title: "📋 Terms",
        body: demoProjectNotice
    },
    linkGDPR: {
        title: "🇪🇺 GDPR Note",
        body: demoProjectNotice
    },
    linkPrivacy2: {
        title: "🔒 Privacy Note",
        body: demoProjectNotice
    },
    linkTerms2: {
        title: "📋 Terms",
        body: demoProjectNotice
    },
    linkSecurityAudit: {
        title: "🛡️ Security Note",
        body: demoProjectNotice
    },
    linkCareers: {
        title: "💼 Careers",
        body: demoProjectNotice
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
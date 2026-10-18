// =========================================================
//                  FINNEST DASHBOARD CORE LOGIC
// =========================================================

// API Base URL - auto-resolves for both local split development and single-origin cloud deployment
var API_BASE_URL = (typeof window !== "undefined" && window.API_BASE_URL) || (
    typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && window.location.port !== "5000"
        ? "http://localhost:5000/api"
        : (typeof window !== "undefined" ? `${window.location.origin}/api` : "http://localhost:5000/api")
);

document.addEventListener("DOMContentLoaded", () => {

    // Immediate, standalone database health check (runs before auth & regularly)
    async function checkBackendHealth() {
        const dbText = document.getElementById("dbStatusText");
        const dbPill = document.getElementById("dbStatusPill");
        try {
            const res = await fetch(`${API_BASE_URL}/health`);
            if (!res.ok) throw new Error("Health check returned HTTP " + res.status);
            const data = await res.json();
            if (data && data.database === "connected") {
                if (dbText) dbText.innerText = "MongoDB Live";
                if (dbPill) {
                    dbPill.className = "db-status-pill connected";
                    dbPill.title = "Connected to Live MongoDB Database";
                }
            } else if (data && data.status === "ok") {
                if (dbText) dbText.innerText = "In-Memory DB";
                if (dbPill) {
                    dbPill.className = "db-status-pill in-memory";
                    dbPill.title = "Operating on Fast In-Memory Database";
                }
            } else {
                if (dbText) dbText.innerText = "Offline Mode";
                if (dbPill) {
                    dbPill.className = "db-status-pill offline";
                    dbPill.title = "Backend Database Offline";
                }
            }
        } catch (err) {
            if (dbText) dbText.innerText = "Offline Mode";
            if (dbPill) {
                dbPill.className = "db-status-pill offline";
                dbPill.title = "Backend unreachable at " + API_BASE_URL;
            }
        }
    }
    checkBackendHealth();
    setInterval(checkBackendHealth, 20000);

    // 1. Session check — Verify JWT token exists in localStorage
    const token = localStorage.getItem("finNestToken");
    if (!token) {
        window.location.href = "login.html";
        return;
    }

    // Authenticated API request helper function
    async function apiRequest(endpoint, options = {}) {
        const currentToken = localStorage.getItem("finNestToken");
        if (!currentToken) {
            window.location.href = "login.html";
            return null;
        }

        const headers = {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${currentToken}`,
            ...(options.headers || {})
        };

        try {
            const res = await fetch(`${API_BASE_URL}${endpoint}`, {
                ...options,
                headers
            });

            if (res.status === 401) {
                // Token invalid or expired — clear token and redirect to login
                console.warn("Session expired or unauthorized. Redirecting to login.");
                localStorage.removeItem("finNestToken");
                window.location.href = "login.html";
                return null;
            }

            const data = await res.json();
            return data;
        } catch (err) {
            console.error(`API Request Error [${endpoint}]:`, err);
            showToast("⚠️ Backend connection error. Ensure API is running at " + API_BASE_URL);
            return null;
        }
    }

    // 2. Currency Configuration & Formatting
    const CURRENCY_CONFIGS = {
        INR: { symbol: "₹", locale: "en-IN", name: "INR (₹)" },
        USD: { symbol: "$", locale: "en-US", name: "USD ($)" },
        EUR: { symbol: "€", locale: "de-DE", name: "EUR (€)" },
        GBP: { symbol: "£", locale: "en-GB", name: "GBP (£)" }
    };

    const savedCurrency = localStorage.getItem("finNestCurrency");
    let activeCurrency = savedCurrency && CURRENCY_CONFIGS[savedCurrency] ? savedCurrency : "INR";

    function cycleCurrency() {
        const list = Object.keys(CURRENCY_CONFIGS);
        const nextIdx = (list.indexOf(activeCurrency) + 1) % list.length;
        activeCurrency = list[nextIdx];
        localStorage.setItem("finNestCurrency", activeCurrency);
        updateCurrencyUI();
        refreshUI();
        showToast(`Preferred currency changed to ${CURRENCY_CONFIGS[activeCurrency].name} 🪙`);
    }

    function formatCurrency(amount) {
        const conf = CURRENCY_CONFIGS[activeCurrency];
        const num = Number(amount) || 0;
        return conf.symbol + num.toLocaleString(conf.locale, {
            maximumFractionDigits: 0
        });
    }

    function getCurrencySymbol() {
        return CURRENCY_CONFIGS[activeCurrency].symbol;
    }

    function updateCurrencyUI() {
        const symbol = getCurrencySymbol();
        const badge = document.getElementById("currentCurrencyBadge");
        if (badge) badge.innerText = CURRENCY_CONFIGS[activeCurrency].name;

        // Update modal, budget chips, and input symbols
        document.querySelectorAll(".currency-tag").forEach(el => el.innerText = symbol);
        document.querySelectorAll(".curr-symbol-tag").forEach(el => el.innerText = symbol);
        document.querySelectorAll(".cyber-curr-chip").forEach(el => el.innerText = symbol);

        const currSelect = document.getElementById("settingsCurrencySelect");
        if (currSelect) currSelect.value = activeCurrency;
    }

    // 3. User display initialization
    const userNameDisplay = document.getElementById("userNameDisplay");
    const userEmailDisplay = document.getElementById("userEmailDisplay");
    const greetingDisplay = document.getElementById("greetingDisplay");
    const avatarInitials = document.getElementById("avatarInitials");
    const mobileAvatarInitials = document.getElementById("mobileAvatarInitials");

    let currentUser = { name: "FinNest User", email: "user@finnest.com" };

    function renderUserInfo() {
        if (userNameDisplay) userNameDisplay.innerText = currentUser.name || "FinNest User";
        if (userEmailDisplay) userEmailDisplay.innerText = currentUser.email || "user@finnest.com";
        if (greetingDisplay) {
            const firstName = (currentUser.name || "User").split(" ")[0];
            greetingDisplay.innerHTML = `Hello, <span>${firstName}</span>`;
        }
        if (avatarInitials || mobileAvatarInitials) {
            const parts = (currentUser.name || "User").trim().split(" ");
            let initials = parts[0][0];
            if (parts.length > 1) initials += parts[parts.length - 1][0];
            const inText = initials.toUpperCase();
            if (avatarInitials) avatarInitials.innerText = inText;
            if (mobileAvatarInitials) mobileAvatarInitials.innerText = inText;
        }
    }
    renderUserInfo();

    // Current Date Display
    const currentDateDisplay = document.getElementById("currentDateDisplay");
    if (currentDateDisplay) {
        const options = { year: 'numeric', month: 'long', day: 'numeric' };
        currentDateDisplay.innerText = new Date().toLocaleDateString('en-US', options);
    }

    // Cursor Glow
    const glow = document.querySelector(".cursor-glow");
    document.addEventListener("mousemove", (e) => {
        if (glow) {
            glow.style.left = e.clientX + "px";
            glow.style.top = e.clientY + "px";
        }
    });

    // 4. Mobile Navigation Drawer
    const dashboardSidebar = document.getElementById("dashboardSidebar");
    const mobileMenuToggle = document.getElementById("mobileMenuToggle");
    const sidebarCloseBtn = document.getElementById("sidebarCloseBtn");
    const sidebarBackdrop = document.getElementById("sidebarBackdrop");

    function openSidebar() {
        if (dashboardSidebar) dashboardSidebar.classList.add("open");
        if (sidebarBackdrop) sidebarBackdrop.classList.add("active");
    }

    function closeSidebar() {
        if (dashboardSidebar) dashboardSidebar.classList.remove("open");
        if (sidebarBackdrop) sidebarBackdrop.classList.remove("active");
    }

    if (mobileMenuToggle) mobileMenuToggle.addEventListener("click", openSidebar);
    if (sidebarCloseBtn) sidebarCloseBtn.addEventListener("click", closeSidebar);
    if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", closeSidebar);

    // 5. Sidebar Menu View Switcher
    const menuItems = document.querySelectorAll(".menu-item");
    const viewSections = document.querySelectorAll(".dashboard-view-section");

    menuItems.forEach(item => {
        item.addEventListener("click", () => {
            const targetId = item.getAttribute("data-target");

            menuItems.forEach(mi => mi.classList.remove("active"));
            viewSections.forEach(vs => vs.classList.remove("active"));

            item.classList.add("active");
            const targetSection = document.getElementById(targetId);
            if (targetSection) targetSection.classList.add("active");

            // Close mobile sidebar on select
            closeSidebar();

            // Render view-specific content
            if (targetId === "analytics-view") {
                renderAnalyticsView();
            } else if (targetId === "budgets-view") {
                initLimitsVisuals();
            } else if (targetId === "overview-view") {
                renderOverviewCharts();
            }
        });
    });

    // Sub-navigation triggers
    const viewAllTxnsBtn = document.getElementById("viewAllTxnsBtn");
    if (viewAllTxnsBtn) {
        viewAllTxnsBtn.addEventListener("click", () => {
            const txnMenu = document.querySelector('.menu-item[data-target="transactions-view"]');
            if (txnMenu) txnMenu.click();
        });
    }

    const adjustLimitsNavBtn = document.getElementById("adjustLimitsNavBtn");
    if (adjustLimitsNavBtn) {
        adjustLimitsNavBtn.addEventListener("click", () => {
            const budgetMenu = document.querySelector('.menu-item[data-target="budgets-view"]');
            if (budgetMenu) budgetMenu.click();
        });
    }

    const goToAIChatBtn = document.getElementById("goToAIChatBtn");
    if (goToAIChatBtn) {
        goToAIChatBtn.addEventListener("click", () => {
            const aiMenu = document.querySelector('.menu-item[data-target="ai-view"]');
            if (aiMenu) aiMenu.click();
        });
    }

    // 6. Data Initialization (Asynchronously fetched from backend via JWT)
    const defaultTxns = [
        { id: "1", title: "Salary Credit", category: "salary", type: "income", amount: 80000, date: "2026-07-01" },
        { id: "2", title: "Office Bonus", category: "salary", type: "income", amount: 2500, date: "2026-07-10" },
        { id: "3", title: "Amazon Shopping", category: "shopping", type: "expense", amount: 3450, date: "2026-07-03" },
        { id: "4", title: "Netflix Premium", category: "bills", type: "expense", amount: 649, date: "2026-07-05" },
        { id: "5", title: "Monthly Rent", category: "bills", type: "expense", amount: 15000, date: "2026-07-01" },
        { id: "6", title: "McDonalds Dinner", category: "food", type: "expense", amount: 1850, date: "2026-07-11" },
        { id: "7", title: "Stock Dividend", category: "investment", type: "income", amount: 3200, date: "2026-07-08" },
        { id: "8", title: "Electricity & WiFi", category: "bills", type: "expense", amount: 2800, date: "2026-07-09" }
    ];

    const defaultLimits = {
        food: 15000,
        shopping: 10000,
        bills: 20000,
        investment: 25000,
        other: 8000
    };

    const defaultGoal = {
        title: "Emergency Fund",
        target: 100000,
        current: 72000
    };

    let transactions = [];
    let limits = { ...defaultLimits };
    let savingsGoal = { ...defaultGoal };

    // Fetch live user and financial data from Node.js backend
    async function loadDashboardData() {
        try {
            // Fetch authenticated user profile
            const userRes = await apiRequest("/auth/me");
            if (userRes && userRes.success && userRes.user) {
                currentUser = userRes.user;
                renderUserInfo();
            }

            // Fetch transactions, budget limits, savings goal, and health in parallel
            const [txnsRes, budgetsRes, goalRes, healthRes] = await Promise.all([
                apiRequest("/transactions"),
                apiRequest("/budgets"),
                apiRequest("/savings-goal"),
                apiRequest("/health")
            ]);

            if (txnsRes && txnsRes.success) {
                transactions = txnsRes.data || [];
            }
            if (budgetsRes && budgetsRes.success) {
                limits = budgetsRes.limits || defaultLimits;
            }
            if (goalRes && goalRes.success && goalRes.data) {
                savingsGoal = goalRes.data;
            }

            // Update Database health status pill
            const dbText = document.getElementById("dbStatusText");
            const dbPill = document.getElementById("dbStatusPill");
            if (healthRes && healthRes.database === "connected") {
                if (dbText) dbText.innerText = "MongoDB Live";
                if (dbPill) dbPill.className = "db-status-pill connected";
            } else if (healthRes && healthRes.status === "ok") {
                if (dbText) dbText.innerText = "In-Memory DB";
                if (dbPill) dbPill.className = "db-status-pill in-memory";
            } else if (dbText && dbText.innerText === "Checking DB...") {
                if (dbText) dbText.innerText = "Offline Mode";
                if (dbPill) dbPill.className = "db-status-pill offline";
            }

            refreshUI();
        } catch (err) {
            console.error("Dashboard initial load failed:", err);
            showToast("⚠️ Could not load data from backend server.");
        }
    }

    // 7. Savings Goal Widget & Logic
    function updateSavingsGoalUI() {
        const titleEl = document.getElementById("overviewGoalTitle");
        const pctEl = document.getElementById("overviewGoalPct");
        const valEl = document.getElementById("overviewGoalValues");
        const fillEl = document.getElementById("overviewGoalFill");

        const target = Number(savingsGoal.target) || 1;
        const current = Number(savingsGoal.current) || 0;
        const pct = Math.min(Math.round((current / target) * 100), 100);

        if (titleEl) titleEl.innerText = savingsGoal.title || "Savings Goal";
        if (pctEl) pctEl.innerText = `${pct}%`;
        if (valEl) valEl.innerText = `${formatCurrency(current)} / ${formatCurrency(target)}`;
        if (fillEl) fillEl.style.width = `${pct}%`;
    }

    // 8. Metric Cards & Quick AI Summary with Animated Counters
    let prevMetrics = { balance: 0, income: 0, expenses: 0, initialized: false };

    function animateNumber(el, start, end, duration = 650) {
        if (!el) return;
        if (!prevMetrics.initialized) {
            el.innerText = formatCurrency(end);
            return;
        }
        const startTime = performance.now();
        const diff = end - start;
        if (diff === 0) {
            el.innerText = formatCurrency(end);
            return;
        }

        function update(now) {
            const progress = Math.min((now - startTime) / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3);
            const val = Math.round(start + diff * ease);
            el.innerText = formatCurrency(val);
            if (progress < 1) {
                requestAnimationFrame(update);
            } else {
                el.innerText = formatCurrency(end);
            }
        }
        requestAnimationFrame(update);
    }

    function updateDashboardMetrics() {
        let income = 0;
        let expenses = 0;

        transactions.forEach(txn => {
            const amount = Number(txn.amount) || 0;
            if (txn.type === "income") {
                income += amount;
            } else {
                expenses += amount;
            }
        });

        const totalBalance = income - expenses;

        const balEl = document.getElementById("totalBalanceVal");
        const incEl = document.getElementById("monthlyIncomeVal");
        const expEl = document.getElementById("monthlyExpenseVal");

        if (balEl) animateNumber(balEl, prevMetrics.balance, totalBalance);
        if (incEl) animateNumber(incEl, prevMetrics.income, income);
        if (expEl) animateNumber(expEl, prevMetrics.expenses, expenses);

        prevMetrics.balance = totalBalance;
        prevMetrics.income = income;
        prevMetrics.expenses = expenses;
        prevMetrics.initialized = true;

        // Subtitle counts
        const incCount = transactions.filter(t => t.type === "income").length;
        const expCount = transactions.filter(t => t.type === "expense").length;
        const incSub = document.getElementById("incomeCountSub");
        const expSub = document.getElementById("expenseCountSub");
        const balSub = document.getElementById("balanceHealthSub");

        if (incSub) incSub.innerText = `${incCount} credits logged`;
        if (expSub) expSub.innerText = `${expCount} debits logged`;
        if (balSub) {
            const rate = income > 0 ? ((totalBalance / income) * 100).toFixed(0) : 0;
            balSub.innerText = totalBalance >= 0 ? `Net surplus (${rate}% savings rate)` : `Deficit warning!`;
        }

        // Quick AI Insight Box update
        updateQuickAIInsight(income, expenses, totalBalance);
    }

    function updateQuickAIInsight(income, expenses, balance) {
        const boxText = document.getElementById("quickInsightText");
        const rateVal = document.getElementById("quickSavingsRateVal");
        const topCatVal = document.getElementById("quickTopCategoryVal");
        const badge = document.getElementById("quickInsightBadge");

        const savingsRate = income > 0 ? ((balance / income) * 100).toFixed(1) : 0;
        if (rateVal) rateVal.innerText = `${savingsRate}%`;

        // Calculate top category
        const catTotals = {};
        transactions.forEach(t => {
            if (t.type === "expense") {
                catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount);
            }
        });
        let topCat = "None";
        let maxVal = 0;
        for (const [cat, val] of Object.entries(catTotals)) {
            if (val > maxVal) { maxVal = val; topCat = cat; }
        }
        if (topCatVal) topCatVal.innerText = topCat.charAt(0).toUpperCase() + topCat.slice(1);

        if (boxText && badge) {
            if (balance < 0) {
                badge.innerText = "Cashflow Warning";
                badge.style.background = "rgba(239,68,68,0.15)";
                badge.style.borderColor = "rgba(239,68,68,0.3)";
                badge.style.color = "#f87171";
                boxText.innerHTML = `Your monthly spendings exceed earnings by <strong>${formatCurrency(Math.abs(balance))}</strong>. Consider adjusting your <strong>${topCat}</strong> budget limit immediately.`;
            } else if (savingsRate >= 30) {
                badge.innerText = "Super Saver";
                badge.style.background = "rgba(34,197,94,0.15)";
                badge.style.borderColor = "rgba(34,197,94,0.3)";
                badge.style.color = "#4ade80";
                boxText.innerHTML = `Impressive! You are saving <strong>${savingsRate}%</strong> of your monthly income. Consider allocating surplus to your <strong>${savingsGoal.title}</strong> goal.`;
            } else {
                badge.innerText = "Balanced Cashflow";
                badge.style.background = "rgba(96,165,250,0.15)";
                badge.style.borderColor = "rgba(96,165,250,0.3)";
                badge.style.color = "#93c5fd";
                boxText.innerHTML = `You are maintaining a <strong>${savingsRate}%</strong> savings margin. Your largest expense is <strong>${topCat}</strong> (${formatCurrency(maxVal)}).`;
            }
        }
    }

    function getTxnIcon(category) {
        switch (category) {
            case "salary": return '<i class="fa-solid fa-building-columns"></i>';
            case "investment": return '<i class="fa-solid fa-chart-line"></i>';
            case "food": return '<i class="fa-solid fa-utensils"></i>';
            case "shopping": return '<i class="fa-solid fa-bag-shopping"></i>';
            case "bills": return '<i class="fa-solid fa-bolt"></i>';
            default: return '<i class="fa-solid fa-wallet"></i>';
        }
    }

    // 9. Recent Transactions (Overview)
    function renderOverviewTxns() {
        const container = document.getElementById("overviewTxnList");
        if (!container) return;

        container.innerHTML = "";
        const sorted = [...transactions].reverse().slice(0, 4);

        if (sorted.length === 0) {
            container.innerHTML = `<div style="text-align:center; padding: 25px; color: var(--text-muted); font-size:13px;">No transactions logged yet. Add one above!</div>`;
            return;
        }

        sorted.forEach(txn => {
            const div = document.createElement("div");
            div.className = "transaction-item";
            div.innerHTML = `
                <div class="txn-left">
                    <div class="txn-icon ${txn.category}">${getTxnIcon(txn.category)}</div>
                    <div class="txn-details">
                        <h4>${txn.title}${txn.isRecurring ? `<span class="recurring-badge"><i class="fa-solid fa-repeat"></i> ${txn.recurringInterval || 'Monthly'}</span>` : ''}</h4>
                        <p>${new Date(txn.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} &bull; ${txn.category.toUpperCase()}</p>
                    </div>
                </div>
                <div class="txn-right">
                    <div class="txn-amount ${txn.type}">${txn.type === "income" ? "+" : "-"}${formatCurrency(txn.amount)}</div>
                    <div class="txn-actions-cell">
                        <button class="edit-txn-btn" data-id="${txn.id || txn._id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
                        <button class="delete-txn-btn" data-id="${txn.id || txn._id}" title="Delete"><i class="fa-solid fa-trash-can"></i></button>
                    </div>
                </div>
            `;
            container.appendChild(div);
        });

        attachTxnActionEvents(container);
    }

    // 10. Full Ledger Transactions View with Filters & Sorting
    function renderFullTxns() {
        const container = document.getElementById("fullTxnList");
        const searchInput = document.getElementById("searchTxn");
        const filterTypeSelect = document.getElementById("filterType");
        const filterCatSelect = document.getElementById("filterCategory");
        const sortSelect = document.getElementById("sortTxn");

        if (!container) return;

        const query = searchInput ? searchInput.value.toLowerCase().trim() : "";
        const typeFilter = filterTypeSelect ? filterTypeSelect.value : "all";
        const catFilter = filterCatSelect ? filterCatSelect.value : "all";
        const sortOrder = sortSelect ? sortSelect.value : "date-desc";

        container.innerHTML = "";

        let filtered = transactions.filter(txn => {
            const matchesQuery = txn.title.toLowerCase().includes(query) || txn.category.toLowerCase().includes(query);
            const matchesType = typeFilter === "all" || txn.type === typeFilter;
            const matchesCat = catFilter === "all" || txn.category === catFilter;
            return matchesQuery && matchesType && matchesCat;
        });

        // Sorting
        filtered.sort((a, b) => {
            if (sortOrder === "date-desc") return new Date(b.date) - new Date(a.date);
            if (sortOrder === "date-asc") return new Date(a.date) - new Date(b.date);
            if (sortOrder === "amount-desc") return Number(b.amount) - Number(a.amount);
            if (sortOrder === "amount-asc") return Number(a.amount) - Number(b.amount);
            return 0;
        });

        // Ledger totals bar
        let totalInc = 0;
        let totalExp = 0;
        filtered.forEach(t => {
            if (t.type === "income") totalInc += Number(t.amount);
            else totalExp += Number(t.amount);
        });

        const countEl = document.getElementById("filteredTxnCount");
        const incEl = document.getElementById("filteredTotalIncome");
        const expEl = document.getElementById("filteredTotalExpense");

        if (countEl) countEl.innerText = `Showing ${filtered.length} record${filtered.length === 1 ? '' : 's'}`;
        if (incEl) incEl.innerText = `+${formatCurrency(totalInc)}`;
        if (expEl) expEl.innerText = `-${formatCurrency(totalExp)}`;

        if (filtered.length === 0) {
            container.innerHTML = `<div style="text-align:center; padding: 50px 20px; color: var(--text-muted); font-size:14px;"><i class="fa-solid fa-receipt" style="font-size:28px; margin-bottom:10px; opacity:0.4; display:block;"></i>No matching transactions found. Try adjusting your filters.</div>`;
            return;
        }

        filtered.forEach(txn => {
            const div = document.createElement("div");
            div.className = "transaction-item";
            div.innerHTML = `
                <div class="txn-left">
                    <div class="txn-icon ${txn.category}">${getTxnIcon(txn.category)}</div>
                    <div class="txn-details">
                        <h4>${txn.title}${txn.isRecurring ? `<span class="recurring-badge"><i class="fa-solid fa-repeat"></i> ${txn.recurringInterval || 'Monthly'}</span>` : ''}</h4>
                        <p>${new Date(txn.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} &bull; <span style="text-transform:uppercase;">${txn.category}</span></p>
                    </div>
                </div>
                <div class="txn-right">
                    <div class="txn-amount ${txn.type}">${txn.type === "income" ? "+" : "-"}${formatCurrency(txn.amount)}</div>
                    <div class="txn-actions-cell">
                        <button class="edit-txn-btn" data-id="${txn.id || txn._id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
                        <button class="delete-txn-btn" data-id="${txn.id || txn._id}" title="Delete"><i class="fa-solid fa-trash-can"></i></button>
                    </div>
                </div>
            `;
            container.appendChild(div);
        });

        attachTxnActionEvents(container);
    }

    function attachTxnActionEvents(parent) {
        // Delete events — Call backend DELETE endpoint with loading state
        parent.querySelectorAll(".delete-txn-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                const id = btn.getAttribute("data-id");
                if (!confirm("Are you sure you want to delete this transaction?")) return;

                const origHtml = btn.innerHTML;
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

                const res = await apiRequest(`/transactions/${id}`, { method: "DELETE" });
                if (res && res.success) {
                    transactions = transactions.filter(t => (t.id != id && t._id != id));
                    refreshUI();
                    showToast("Transaction removed successfully! 🗑️");
                } else {
                    btn.disabled = false;
                    btn.innerHTML = origHtml;
                    showToast("⚠️ " + (res?.error || res?.message || "Failed to delete transaction."));
                }
            });
        });

        // Edit events
        parent.querySelectorAll(".edit-txn-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const id = btn.getAttribute("data-id");
                openEditModal(id);
            });
        });
    }

    // Filter listeners
    if (document.getElementById("searchTxn")) {
        document.getElementById("searchTxn").addEventListener("input", renderFullTxns);
    }
    if (document.getElementById("filterType")) {
        document.getElementById("filterType").addEventListener("change", renderFullTxns);
    }
    if (document.getElementById("filterCategory")) {
        document.getElementById("filterCategory").addEventListener("change", renderFullTxns);
    }
    if (document.getElementById("sortTxn")) {
        document.getElementById("sortTxn").addEventListener("change", renderFullTxns);
    }

    // 11. Export Transactions to CSV
    const exportTxnBtn = document.getElementById("exportTxnBtn");
    if (exportTxnBtn) {
        exportTxnBtn.addEventListener("click", () => {
            if (transactions.length === 0) {
                showToast("No transactions available to export.");
                return;
            }

            const symbol = getCurrencySymbol();
            let csv = "ID,Date,Title,Category,Type,Amount (" + activeCurrency + ")\n";

            transactions.forEach(t => {
                const escapedTitle = '"' + t.title.replaceAll('"', '""') + '"';
                csv += `${t.id || t._id},${t.date},${escapedTitle},${t.category},${t.type},${t.amount}\n`;
            });

            const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            const timestamp = new Date().toISOString().split("T")[0];
            link.setAttribute("download", `finnest_transactions_${timestamp}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showToast("Transaction ledger exported as CSV! 📥");
        });
    }

    // 12. Add Transaction Form Submission
    const addTxnForm = document.getElementById("addTransactionForm");
    if (addTxnForm) {
        addTxnForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const title = document.getElementById("txnTitle").value.trim();
            const category = document.getElementById("txnCategory").value;
            const type = document.getElementById("txnType").value;
            const amount = Number(document.getElementById("txnAmount").value);

            if (!title || !category || !type || isNaN(amount) || amount <= 0) {
                showToast("⚠️ Please enter a valid title and positive amount.");
                return;
            }

            const submitBtn = addTxnForm.querySelector('button[type="submit"]');
            const originalBtnContent = submitBtn ? submitBtn.innerHTML : "";
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Adding...';
            }

            const isRecurring = document.getElementById("txnIsRecurring") ? document.getElementById("txnIsRecurring").checked : false;
            const recurringInterval = document.getElementById("txnRecurringInterval") ? document.getElementById("txnRecurringInterval").value : "none";

            const res = await apiRequest("/transactions", {
                method: "POST",
                body: JSON.stringify({
                    title,
                    category,
                    type,
                    amount,
                    date: new Date().toISOString().split("T")[0],
                    isRecurring,
                    recurringInterval: isRecurring ? recurringInterval : "none"
                })
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnContent;
            }

            if (res && res.success) {
                transactions.unshift(res.data);
                refreshUI();
                addTxnForm.reset();
                const smartPill = document.getElementById("smartCategoryPill");
                if (smartPill) smartPill.style.display = "none";
                const freqSelect = document.getElementById("txnRecurringInterval");
                if (freqSelect) freqSelect.style.display = "none";
                showToast(`Logged ${type === 'income' ? 'Income' : 'Expense'}: ${title} (+${formatCurrency(amount)}) ✅`);
            } else {
                showToast("⚠️ " + (res?.error || res?.message || "Failed to log transaction."));
            }
        });
    }

    // 13. Edit Transaction Modal Logic
    const editTxnModal = document.getElementById("editTxnModal");
    const editTxnForm = document.getElementById("editTxnForm");
    const closeEditTxnModal = document.getElementById("closeEditTxnModal");
    const cancelEditTxnBtn = document.getElementById("cancelEditTxnBtn");

    function openEditModal(id) {
        const txn = transactions.find(t => (t.id == id || t._id == id));
        if (!txn) return;

        document.getElementById("editTxnId").value = txn.id || txn._id;
        document.getElementById("editTxnTitle").value = txn.title;
        document.getElementById("editTxnCategory").value = txn.category;
        document.getElementById("editTxnType").value = txn.type;
        document.getElementById("editTxnAmount").value = txn.amount;
        document.getElementById("editTxnDate").value = txn.date;

        const isRecCheck = document.getElementById("editTxnIsRecurring");
        const isRecSelect = document.getElementById("editTxnRecurringInterval");
        if (isRecCheck) {
            isRecCheck.checked = Boolean(txn.isRecurring);
            if (isRecSelect) {
                isRecSelect.value = txn.recurringInterval || "monthly";
                isRecSelect.style.display = isRecCheck.checked ? "inline-block" : "none";
            }
        }

        if (editTxnModal) editTxnModal.style.display = "flex";
    }

    function closeEditModal() {
        if (editTxnModal) editTxnModal.style.display = "none";
    }

    if (closeEditTxnModal) closeEditTxnModal.addEventListener("click", closeEditModal);
    if (cancelEditTxnBtn) cancelEditTxnBtn.addEventListener("click", closeEditModal);

    if (editTxnForm) {
        editTxnForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const id = document.getElementById("editTxnId").value;
            const title = document.getElementById("editTxnTitle").value.trim();
            const category = document.getElementById("editTxnCategory").value;
            const type = document.getElementById("editTxnType").value;
            const amount = Number(document.getElementById("editTxnAmount").value);
            const date = document.getElementById("editTxnDate").value;

            if (!title || !category || !type || isNaN(amount) || amount <= 0) {
                showToast("⚠️ Please enter valid transaction details.");
                return;
            }

            const saveBtn = editTxnForm.querySelector('button[type="submit"]');
            const origSaveText = saveBtn ? saveBtn.innerHTML : "";
            if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            }

            const isRecurring = document.getElementById("editTxnIsRecurring") ? document.getElementById("editTxnIsRecurring").checked : false;
            const recurringInterval = document.getElementById("editTxnRecurringInterval") ? document.getElementById("editTxnRecurringInterval").value : "none";

            const res = await apiRequest(`/transactions/${id}`, {
                method: "PUT",
                body: JSON.stringify({
                    title,
                    category,
                    type,
                    amount,
                    date,
                    isRecurring,
                    recurringInterval: isRecurring ? recurringInterval : "none"
                })
            });

            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = origSaveText;
            }

            if (res && res.success) {
                const idx = transactions.findIndex(t => (t.id == id || t._id == id));
                if (idx !== -1) {
                    transactions[idx] = res.data;
                }
                refreshUI();
                closeEditModal();
                showToast("Transaction updated successfully! ✏️");
            } else {
                showToast("⚠️ " + (res?.error || res?.message || "Failed to update transaction."));
            }
        });
    }

    // 14. Savings Goal Modals (Edit & Quick Contribute)
    const goalModal = document.getElementById("goalModal");
    const editGoalBtn = document.getElementById("editGoalBtn");
    const closeGoalModal = document.getElementById("closeGoalModal");
    const cancelGoalBtn = document.getElementById("cancelGoalBtn");
    const savingsGoalForm = document.getElementById("savingsGoalForm");

    if (editGoalBtn && goalModal) {
        editGoalBtn.addEventListener("click", () => {
            document.getElementById("goalTitleInput").value = savingsGoal.title;
            document.getElementById("goalTargetInput").value = savingsGoal.target;
            document.getElementById("goalCurrentInput").value = savingsGoal.current;
            goalModal.style.display = "flex";
        });
    }

    if (closeGoalModal) closeGoalModal.addEventListener("click", () => goalModal.style.display = "none");
    if (cancelGoalBtn) cancelGoalBtn.addEventListener("click", () => goalModal.style.display = "none");

    if (savingsGoalForm) {
        savingsGoalForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const title = document.getElementById("goalTitleInput").value.trim();
            const target = Number(document.getElementById("goalTargetInput").value);
            const current = Number(document.getElementById("goalCurrentInput").value);

            if (!title || isNaN(target) || target <= 0) {
                showToast("⚠️ Please enter a valid target amount.");
                return;
            }

            const submitBtn = savingsGoalForm.querySelector('button[type="submit"]');
            const origText = submitBtn ? submitBtn.innerHTML : "";
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            }

            const res = await apiRequest("/savings-goal", {
                method: "PUT",
                body: JSON.stringify({ title, target, current })
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origText;
            }

            if (res && res.success) {
                savingsGoal = res.data;
                updateSavingsGoalUI();
                if (goalModal) goalModal.style.display = "none";
                showToast("Savings Goal updated! 🎯");
            } else {
                showToast("⚠️ " + (res?.error || res?.message || "Failed to update savings goal."));
            }
        });
    }

    // Quick Contribute Modal
    const contributeModal = document.getElementById("contributeModal");
    const contributeGoalBtn = document.getElementById("contributeGoalBtn");
    const closeContributeModal = document.getElementById("closeContributeModal");
    const cancelContributeBtn = document.getElementById("cancelContributeBtn");
    const contributeGoalForm = document.getElementById("contributeGoalForm");
    const contributeGoalName = document.getElementById("contributeGoalName");

    if (contributeGoalBtn && contributeModal) {
        contributeGoalBtn.addEventListener("click", () => {
            if (contributeGoalName) contributeGoalName.innerText = savingsGoal.title;
            document.getElementById("contributeAmountInput").value = "";
            contributeModal.style.display = "flex";
        });
    }

    if (closeContributeModal) closeContributeModal.addEventListener("click", () => contributeModal.style.display = "none");
    if (cancelContributeBtn) cancelContributeBtn.addEventListener("click", () => contributeModal.style.display = "none");

    if (contributeGoalForm) {
        contributeGoalForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const amt = Number(document.getElementById("contributeAmountInput").value);
            if (isNaN(amt) || amt <= 0) {
                showToast("⚠️ Please enter a positive deposit amount.");
                return;
            }

            const submitBtn = contributeGoalForm.querySelector('button[type="submit"]');
            const origText = submitBtn ? submitBtn.innerHTML : "";
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Depositing...';
            }

            const res = await apiRequest("/savings-goal/contribute", {
                method: "POST",
                body: JSON.stringify({ amount: amt })
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origText;
            }

            if (res && res.success) {
                savingsGoal = res.data;
                updateSavingsGoalUI();
                if (contributeModal) contributeModal.style.display = "none";

                if (savingsGoal.current >= savingsGoal.target) {
                    showCelebrationModal(savingsGoal.title);
                } else {
                    showToast(`Deposited ${formatCurrency(amt)} to ${savingsGoal.title}! 💰`);
                }
            } else {
                showToast("⚠️ " + (res?.error || res?.message || "Failed to process contribution."));
            }
        });
    }

    // 15. Budgets Progress & Limits
    function updateBudgetProgress() {
        const container = document.getElementById("overviewBudgetList");
        if (!container) return;

        container.innerHTML = "";
        const categories = [
            { key: "food", name: "Food & Dining", color: "#EF4444", icon: "fa-utensils" },
            { key: "shopping", name: "Shopping", color: "#F59E0B", icon: "fa-bag-shopping" },
            { key: "bills", name: "Bills & Utilities", color: "#06B6D4", icon: "fa-bolt" },
            { key: "investment", name: "Investment", color: "#10B981", icon: "fa-chart-line" },
            { key: "other", name: "Other / Misc", color: "#8B5CF6", icon: "fa-wallet" }
        ];

        categories.forEach(cat => {
            let spent = 0;
            transactions.forEach(t => {
                if (t.type === "expense" && t.category === cat.key) {
                    spent += Number(t.amount);
                }
            });

            const limit = limits[cat.key] || 10000;
            const percentage = Math.min(Math.round((spent / limit) * 100), 100);
            const isWarning = (spent / limit) >= 0.85;

            const div = document.createElement("div");
            div.className = "budget-item";
            div.innerHTML = `
                <div class="budget-info">
                    <h4 style="display:flex; align-items:center; gap:8px;">
                        <i class="fa-solid ${cat.icon}" style="color:${cat.color}; font-size:13px;"></i>
                        ${cat.name}
                    </h4>
                    <p><span>${formatCurrency(spent)}</span> of <span>${formatCurrency(limit)}</span> (${percentage}%)</p>
                </div>
                <div class="budget-bar">
                    <div class="budget-fill" style="width: ${percentage}%; background: ${cat.color};"></div>
                </div>
                ${isWarning ? `
                    <div class="budget-warning" style="display:flex; align-items:center; gap:8px; color:#FCA5A5; font-size:11px; margin-top:8px;">
                        <i class="fa-solid fa-triangle-exclamation"></i> Warning: Spent exceeds 85% of monthly limit!
                    </div>
                ` : ''}
            `;
            container.appendChild(div);
        });
    }

    function initLimitsVisuals() {
        const container = document.getElementById("limitsVisualContainer");
        if (!container) return;

        container.innerHTML = "";
        const categories = [
            { key: "food", name: "Food & Dining", color: "#EF4444" },
            { key: "shopping", name: "Shopping", color: "#F59E0B" },
            { key: "bills", name: "Bills & Utilities", color: "#06B6D4" },
            { key: "investment", name: "Investment Target", color: "#10B981" },
            { key: "other", name: "Other / Misc", color: "#8B5CF6" }
        ];

        categories.forEach(cat => {
            let spent = 0;
            transactions.forEach(t => {
                if (t.type === "expense" && t.category === cat.key) {
                    spent += Number(t.amount);
                }
            });

            const limit = limits[cat.key] || 10000;
            const remaining = Math.max(limit - spent, 0);
            const percentage = Math.min((spent / limit) * 100, 100);

            const div = document.createElement("div");
            div.style.background = "rgba(255, 255, 255, 0.02)";
            div.style.border = "1px solid var(--border)";
            div.style.padding = "20px";
            div.style.borderRadius = "16px";
            div.innerHTML = `
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <div>
                        <h4 style="font-size:16px; margin-bottom:4px;">${cat.name}</h4>
                        <p style="font-size:12px; color:var(--text-muted)">Remaining: ${formatCurrency(remaining)}</p>
                    </div>
                    <div style="text-align:right;">
                        <h4 style="font-size:16px; color: ${cat.color};">${percentage.toFixed(0)}% Used</h4>
                        <p style="font-size:12px; color:var(--text-muted)">Spent: ${formatCurrency(spent)} of ${formatCurrency(limit)}</p>
                    </div>
                </div>
                <div class="budget-bar" style="height: 10px;">
                    <div class="budget-fill" style="width: ${percentage}%; background: ${cat.color};"></div>
                </div>
            `;
            container.appendChild(div);
        });

        // Initialize form limit inputs
        if (document.getElementById("inputLimitFood")) document.getElementById("inputLimitFood").value = limits.food || 15000;
        if (document.getElementById("inputLimitShopping")) document.getElementById("inputLimitShopping").value = limits.shopping || 10000;
        if (document.getElementById("inputLimitBills")) document.getElementById("inputLimitBills").value = limits.bills || 20000;
        if (document.getElementById("inputLimitInvestment")) document.getElementById("inputLimitInvestment").value = limits.investment || 25000;
        if (document.getElementById("inputLimitOther")) document.getElementById("inputLimitOther").value = limits.other || 8000;
    }

    const adjustBudgetForm = document.getElementById("adjustBudgetForm");
    if (adjustBudgetForm) {
        adjustBudgetForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const newLimits = {
                food: Number(document.getElementById("inputLimitFood").value) || limits.food,
                shopping: Number(document.getElementById("inputLimitShopping").value) || limits.shopping,
                bills: Number(document.getElementById("inputLimitBills").value) || limits.bills,
                investment: Number(document.getElementById("inputLimitInvestment").value) || limits.investment,
                other: Number(document.getElementById("inputLimitOther").value) || limits.other
            };

            const submitBtn = adjustBudgetForm.querySelector('button[type="submit"]');
            const origText = submitBtn ? submitBtn.innerHTML : "";
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            }

            const res = await apiRequest("/budgets", {
                method: "POST",
                body: JSON.stringify({ limits: newLimits })
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origText;
            }

            if (res && res.success) {
                limits = res.limits || newLimits;
                refreshUI();
                showToast("Budget limits saved successfully! ✅");
            } else {
                showToast("⚠️ " + (res?.error || res?.message || "Failed to save budget limits."));
            }
        });
    }

    // 16. Chart.js Visualizations (Overview & Analytics Views)
    let overviewCashflowChartInst = null;
    let overviewDonutChartInst = null;
    let detailedCashflowChartInst = null;
    let detailedDonutChartInst = null;

    function buildCashflowChartData() {
        // Group transactions by date
        const dateMap = {};
        const sorted = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));

        sorted.forEach(t => {
            const d = new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
            if (!dateMap[d]) dateMap[d] = { income: 0, expense: 0 };
            if (t.type === "income") dateMap[d].income += Number(t.amount);
            else dateMap[d].expense += Number(t.amount);
        });

        const labels = Object.keys(dateMap);
        const incomeData = labels.map(l => dateMap[l].income);
        const expenseData = labels.map(l => dateMap[l].expense);

        return { labels, incomeData, expenseData };
    }

    function buildCategoryDonutData() {
        const catMap = { food: 0, shopping: 0, bills: 0, investment: 0, other: 0 };
        transactions.forEach(t => {
            if (t.type === "expense") {
                catMap[t.category] = (catMap[t.category] || 0) + Number(t.amount);
            }
        });

        const labels = ["Food & Dining", "Shopping", "Bills", "Investment", "Other"];
        const data = [catMap.food, catMap.shopping, catMap.bills, catMap.investment, catMap.other];
        const colors = ["#EF4444", "#F59E0B", "#06B6D4", "#10B981", "#8B5CF6"];

        return { labels, data, colors };
    }

    function renderOverviewCharts() {
        if (typeof Chart === "undefined") return;

        const cashflowCanvas = document.getElementById("overviewCashflowChart");
        const donutCanvas = document.getElementById("overviewDonutChart");

        if (cashflowCanvas) {
            const { labels, incomeData, expenseData } = buildCashflowChartData();

            if (overviewCashflowChartInst) overviewCashflowChartInst.destroy();

            const ctx = cashflowCanvas.getContext("2d");
            overviewCashflowChartInst = new Chart(ctx, {
                type: "line",
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: "Income",
                            data: incomeData,
                            borderColor: "#34D399",
                            backgroundColor: "rgba(52, 211, 153, 0.15)",
                            fill: true,
                            tension: 0.35,
                            borderWidth: 2.5,
                            pointBackgroundColor: "#34D399",
                            pointRadius: 4
                        },
                        {
                            label: "Expense",
                            data: expenseData,
                            borderColor: "#F87171",
                            backgroundColor: "rgba(248, 113, 113, 0.12)",
                            fill: true,
                            tension: 0.35,
                            borderWidth: 2.5,
                            pointBackgroundColor: "#F87171",
                            pointRadius: 4
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            labels: { color: "rgba(255,255,255,0.7)", font: { family: "Inter", size: 12 } }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { color: "rgba(255,255,255,0.04)" },
                            ticks: { color: "rgba(255,255,255,0.5)", font: { size: 11 } }
                        },
                        y: {
                            grid: { color: "rgba(255,255,255,0.04)" },
                            ticks: {
                                color: "rgba(255,255,255,0.5)",
                                callback: (val) => formatCurrency(val)
                            }
                        }
                    }
                }
            });
        }

        if (donutCanvas) {
            const { labels, data, colors } = buildCategoryDonutData();
            if (overviewDonutChartInst) overviewDonutChartInst.destroy();

            const ctx = donutCanvas.getContext("2d");
            overviewDonutChartInst = new Chart(ctx, {
                type: "doughnut",
                data: {
                    labels: labels,
                    datasets: [{
                        data: data,
                        backgroundColor: colors,
                        borderColor: "rgba(6, 17, 31, 0.8)",
                        borderWidth: 3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: "bottom",
                            labels: { color: "rgba(255,255,255,0.7)", font: { family: "Inter", size: 12 }, padding: 15 }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => `${ctx.label}: ${formatCurrency(ctx.raw)}`
                            }
                        }
                    },
                    cutout: "68%"
                }
            });
        }
    }

    // Chart toggle pills on Overview
    const btnToggleCashflow = document.getElementById("btnToggleCashflow");
    const btnToggleBreakdown = document.getElementById("btnToggleBreakdown");
    const cashflowCanvas = document.getElementById("overviewCashflowChart");
    const donutCanvas = document.getElementById("overviewDonutChart");

    if (btnToggleCashflow && btnToggleBreakdown) {
        btnToggleCashflow.addEventListener("click", () => {
            btnToggleCashflow.classList.add("active");
            btnToggleBreakdown.classList.remove("active");
            if (cashflowCanvas) cashflowCanvas.style.display = "block";
            if (donutCanvas) donutCanvas.style.display = "none";
            renderOverviewCharts();
        });

        btnToggleBreakdown.addEventListener("click", () => {
            btnToggleBreakdown.classList.add("active");
            btnToggleCashflow.classList.remove("active");
            if (cashflowCanvas) cashflowCanvas.style.display = "none";
            if (donutCanvas) donutCanvas.style.display = "block";
            renderOverviewCharts();
        });
    }

    // 17. Analytics Tab View Details
    function renderAnalyticsView() {
        if (typeof Chart === "undefined") return;

        let totalInc = 0;
        let totalExp = 0;
        let maxExp = 0;
        let maxExpTitle = "None";
        let expCount = 0;

        transactions.forEach(t => {
            const amt = Number(t.amount);
            if (t.type === "income") {
                totalInc += amt;
            } else {
                totalExp += amt;
                expCount++;
                if (amt > maxExp) {
                    maxExp = amt;
                    maxExpTitle = t.title;
                }
            }
        });

        const surplus = totalInc - totalExp;
        const savingsRate = totalInc > 0 ? ((surplus / totalInc) * 100).toFixed(1) : 0;
        const avgExp = expCount > 0 ? Math.round(totalExp / expCount) : 0;

        // KPI element updates
        const rateEl = document.getElementById("kpiSavingsRate");
        const avgEl = document.getElementById("kpiAvgExpense");
        const maxEl = document.getElementById("kpiMaxExpense");
        const maxNameEl = document.getElementById("kpiMaxExpenseName");
        const surplusEl = document.getElementById("kpiNetSurplus");
        const countBadge = document.getElementById("analyticsTxnCount");

        if (rateEl) rateEl.innerText = `${savingsRate}%`;
        if (avgEl) avgEl.innerText = formatCurrency(avgExp);
        if (maxEl) maxEl.innerText = formatCurrency(maxExp);
        if (maxNameEl) maxNameEl.innerText = maxExpTitle;
        if (surplusEl) surplusEl.innerText = formatCurrency(surplus);
        if (countBadge) countBadge.innerText = `${transactions.length} Logged Records`;

        // Render detailed charts
        const lineCanvas = document.getElementById("detailedCashflowChart");
        const donutCanvas = document.getElementById("detailedDonutChart");

        if (lineCanvas) {
            const { labels, incomeData, expenseData } = buildCashflowChartData();
            if (detailedCashflowChartInst) detailedCashflowChartInst.destroy();

            const ctx = lineCanvas.getContext("2d");
            detailedCashflowChartInst = new Chart(ctx, {
                type: "line",
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: "Total Inflow",
                            data: incomeData,
                            borderColor: "#34D399",
                            backgroundColor: "rgba(52, 211, 153, 0.2)",
                            fill: true,
                            tension: 0.35,
                            borderWidth: 3
                        },
                        {
                            label: "Total Outflow",
                            data: expenseData,
                            borderColor: "#F87171",
                            backgroundColor: "rgba(248, 113, 113, 0.15)",
                            fill: true,
                            tension: 0.35,
                            borderWidth: 3
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: "rgba(255,255,255,0.7)" } },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`
                            }
                        }
                    },
                    scales: {
                        x: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "rgba(255,255,255,0.5)" } },
                        y: {
                            grid: { color: "rgba(255,255,255,0.05)" },
                            ticks: {
                                color: "rgba(255,255,255,0.5)",
                                callback: (val) => formatCurrency(val)
                            }
                        }
                    }
                }
            });
        }

        if (donutCanvas) {
            const { labels, data, colors } = buildCategoryDonutData();
            if (detailedDonutChartInst) detailedDonutChartInst.destroy();

            const ctx = donutCanvas.getContext("2d");
            detailedDonutChartInst = new Chart(ctx, {
                type: "doughnut",
                data: {
                    labels: labels,
                    datasets: [{
                        data: data,
                        backgroundColor: colors,
                        borderColor: "rgba(6, 17, 31, 0.8)",
                        borderWidth: 3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: "bottom",
                            labels: { color: "rgba(255,255,255,0.7)", padding: 15 }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => `${ctx.label}: ${formatCurrency(ctx.raw)}`
                            }
                        }
                    },
                    cutout: "65%"
                }
            });
        }
    }

    // 18. AI Financial Advisor Logic
    const aiChatBody = document.getElementById("aiChatBody");
    const aiChatInput = document.getElementById("aiChatInput");
    const aiChatSendBtn = document.getElementById("aiChatSendBtn");
    const aiSuggestions = document.getElementById("aiSuggestions");

    function renderChatMessage(sender, text) {
        if (!aiChatBody) return;

        const div = document.createElement("div");
        div.className = `chat-bubble ${sender}`;

        const icon = sender === "ai"
            ? '<i class="fa-solid fa-robot" style="margin-top: 3px;"></i>'
            : '<i class="fa-solid fa-user" style="margin-top: 3px;"></i>';

        div.innerHTML = `${icon}<div>${text}</div>`;
        aiChatBody.appendChild(div);
        aiChatBody.scrollTop = aiChatBody.scrollHeight;
    }

    function processAIResponse(userInput) {
        const prompt = userInput.toLowerCase();
        let reply = "";

        let totalExpense = 0, foodExpense = 0, shoppingExpense = 0, billsExpense = 0, investmentExpense = 0, income = 0;

        transactions.forEach(t => {
            const val = Number(t.amount);
            if (t.type === "expense") {
                totalExpense += val;
                if (t.category === "food") foodExpense += val;
                else if (t.category === "shopping") shoppingExpense += val;
                else if (t.category === "bills") billsExpense += val;
                else if (t.category === "investment") investmentExpense += val;
            } else {
                income += val;
            }
        });

        const balance = income - totalExpense;
        const userName = ((currentUser && currentUser.name) ? currentUser.name : "User").split(" ")[0];

        // GREETING
        if (prompt.match(/^(hello|hi|hey|sup|good\s*(morning|evening|afternoon))/)) {
            reply = `👋 Hello, <b>${userName}!</b> I'm your FinNest AI Advisor. Here's a live snapshot of your finances:<br><br>
                     💰 Current Balance: <b>${formatCurrency(balance)}</b><br>
                     📈 Total Monthly Income: <b>${formatCurrency(income)}</b><br>
                     📉 Total Expenses Logged: <b>${formatCurrency(totalExpense)}</b><br><br>
                     Ask me anything about your spending habits, budget limits, savings forecasts, or how to reach your <b>${savingsGoal.title}</b> goal faster!`;
        }
        // BALANCE
        else if (prompt.includes("balance") || prompt.includes("how much do i have") || prompt.includes("net worth") || prompt.includes("wallet")) {
            const emoji = balance >= 0 ? "💰" : "⚠️";
            const rate = income > 0 ? ((balance / income) * 100).toFixed(1) : 0;
            reply = `${emoji} Your current balance is <b>${formatCurrency(balance)}</b>.<br><br>
                     &bull; Monthly Income: <b>${formatCurrency(income)}</b><br>
                     &bull; Monthly Expenses: <b>${formatCurrency(totalExpense)}</b><br>
                     ${balance >= 0
                         ? `You are currently saving <b>${rate}%</b> of your total income — excellent job! 🎉`
                         : `⚠️ You are currently spending more than you earn. Review category limits in the Budgets tab.`}`;
        }
        // INCOME
        else if (prompt.includes("income") || prompt.includes("earn") || prompt.includes("salary")) {
            const incomeItems = transactions.filter(t => t.type === "income");
            let detail = incomeItems.map(t => `&bull; ${t.title}: <b>${formatCurrency(t.amount)}</b>`).join("<br>");
            reply = `📈 Your total income this month is <b>${formatCurrency(income)}</b>.<br><br>${detail || "No income credits logged yet."}`;
        }
        // EXPENSES
        else if (prompt.includes("expense") || prompt.includes("spent") || (prompt.includes("spending") && !prompt.includes("habit"))) {
            reply = `📊 Total expenses logged: <b>${formatCurrency(totalExpense)}</b>.<br><br>
                     &bull; 🛒 Shopping: <b>${formatCurrency(shoppingExpense)}</b><br>
                     &bull; 🍔 Food & Dining: <b>${formatCurrency(foodExpense)}</b><br>
                     &bull; 🧾 Bills: <b>${formatCurrency(billsExpense)}</b><br>
                     &bull; 📈 Investment: <b>${formatCurrency(investmentExpense)}</b><br>
                     &bull; Other: <b>${formatCurrency(totalExpense - shoppingExpense - foodExpense - billsExpense - investmentExpense)}</b>`;
        }
        // HABITS / ANALYSIS
        else if (prompt.includes("habit") || prompt.includes("analyze") || prompt.includes("analysis")) {
            const categories = [
                { name: "Bills", spent: billsExpense },
                { name: "Food", spent: foodExpense },
                { name: "Shopping", spent: shoppingExpense }
            ];
            categories.sort((a, b) => b.spent - a.spent);
            reply = `Here is a full analysis of your spending habits, <b>${userName}</b>:<br><br>
                     &bull; Total Monthly Outflow: <b>${formatCurrency(totalExpense)}</b><br>
                     &bull; Highest Category: <b>${categories[0].name}</b> (${formatCurrency(categories[0].spent)})<br>
                     &bull; Expense-to-Income Ratio: <b>${income > 0 ? ((totalExpense / income) * 100).toFixed(1) : 0}%</b><br>
                     &bull; Monthly Surplus: <b>${formatCurrency(balance)}</b><br><br>
                     💡 Recommendation: Try auditing recurring payments in <b>${categories[0].name}</b> to save more for your <b>${savingsGoal.title}</b>.`;
        }
        // FOOD BUDGET
        else if (prompt.includes("food")) {
            const limit = limits.food || 15000;
            const ratio = (foodExpense / limit) * 100;
            if (ratio >= 85) {
                reply = `⚠️ <b>Food Budget Alert!</b> You've spent <b>${formatCurrency(foodExpense)}</b> — that's <b>${ratio.toFixed(1)}%</b> of your ${formatCurrency(limit)} limit. Consider cooking at home this week!`;
            } else {
                reply = `🍔 Food budget looks healthy! Spent <b>${formatCurrency(foodExpense)}</b> of <b>${formatCurrency(limit)}</b> (${ratio.toFixed(0)}%). Remaining: <b>${formatCurrency(limit - foodExpense)}</b>.`;
            }
        }
        // SHOPPING BUDGET
        else if (prompt.includes("shopping") || prompt.includes("shop")) {
            const limit = limits.shopping || 10000;
            const ratio = (shoppingExpense / limit) * 100;
            if (ratio >= 85) {
                reply = `⚠️ <b>Shopping Alert!</b> You've spent <b>${formatCurrency(shoppingExpense)}</b> — <b>${ratio.toFixed(1)}%</b> of your ${formatCurrency(limit)} limit. Avoid impulse purchases!`;
            } else {
                reply = `🛒 Shopping budget is fine. Spent <b>${formatCurrency(shoppingExpense)}</b> of <b>${formatCurrency(limit)}</b> (${ratio.toFixed(0)}%). Remaining: <b>${formatCurrency(limit - shoppingExpense)}</b>.`;
            }
        }
        // BILLS BUDGET
        else if (prompt.includes("bill") || prompt.includes("rent") || prompt.includes("utility")) {
            const limit = limits.bills || 20000;
            const ratio = (billsExpense / limit) * 100;
            if (ratio >= 85) {
                reply = `⚠️ <b>Bills Alert!</b> You've spent <b>${formatCurrency(billsExpense)}</b> — <b>${ratio.toFixed(1)}%</b> of your ${formatCurrency(limit)} limit. Review ongoing subscriptions.`;
            } else {
                reply = `🧾 Bills are under control. Spent <b>${formatCurrency(billsExpense)}</b> of <b>${formatCurrency(limit)}</b> (${ratio.toFixed(0)}%). Remaining: <b>${formatCurrency(limit - billsExpense)}</b>.`;
            }
        }
        // SAVINGS FORECAST
        else if (prompt.includes("forecast") || prompt.includes("saving") || prompt.includes("goal")) {
            const goalPct = Math.min(Math.round((savingsGoal.current / savingsGoal.target) * 100), 100);
            reply = `📈 <b>Savings & Goal Forecast for ${userName}:</b><br><br>
                     &bull; Monthly Surplus: <b>${formatCurrency(balance)}</b><br>
                     &bull; Projected Annual Savings: <b>${formatCurrency(balance * 12)}</b><br>
                     &bull; Active Goal: <b>${savingsGoal.title}</b> (${formatCurrency(savingsGoal.current)} / ${formatCurrency(savingsGoal.target)} &bull; ${goalPct}%)<br><br>
                     ${balance > 0 ? `💡 If you contribute 50% of your surplus monthly (${formatCurrency(balance * 0.5)}), you will finish this goal in approx <b>${Math.max(1, Math.ceil((savingsGoal.target - savingsGoal.current) / (balance * 0.5)))} months</b>.` : "Boost your savings rate by cutting discretionary shopping."}`;
        }
        // SUMMARY / PERFORMANCE
        else if (prompt.includes("summary") || prompt.includes("how am i doing")) {
            const savingsRate = income > 0 ? ((balance / income) * 100) : 0;
            const rating = savingsRate >= 30 ? "🏆 Excellent" : savingsRate >= 15 ? "👍 Good" : savingsRate >= 0 ? "⚠️ Needs Work" : "❌ Overspending";
            reply = `📊 <b>Monthly Summary for ${userName}:</b><br><br>
                     &bull; Total Income: <b>${formatCurrency(income)}</b><br>
                     &bull; Total Expenses: <b>${formatCurrency(totalExpense)}</b><br>
                     &bull; Net Savings: <b>${formatCurrency(balance)}</b><br>
                     &bull; Savings Rate: <b>${savingsRate.toFixed(1)}%</b><br>
                     &bull; Health Rating: <b>${rating}</b><br><br>
                     ${savingsRate >= 20 ? "You're on track for your financial independence targets!" : "Aim for at least 20% savings rate to build an emergency fund."}`;
        }
        // FALLBACK
        else {
            const tips = [
                `💡 Try the 50/30/20 rule: 50% on Needs, 30% on Wants, 20% on Savings & Investments.`,
                `💡 Audit your streaming and app subscriptions. Cancelling just one idle plan can save you hundreds every year.`,
                `💡 Keep at least 3-6 months of basic living expenses in your <b>${savingsGoal.title}</b>.`,
                `💡 Setting up automated recurring deposits on payday eliminates impulse spending before it starts.`
            ];
            reply = `${tips[Math.floor(Math.random() * tips.length)]}<br><br>
                     You can ask me: <em>"What's my balance?"</em>, <em>"Analyze spending habits"</em>, <em>"Food budget status"</em>, or <em>"Forecast my savings"</em>.`;
        }

        // Typing indicator
        const typingDiv = document.createElement("div");
        typingDiv.className = "chat-bubble ai typing-indicator";
        typingDiv.innerHTML = '<i class="fa-solid fa-robot" style="margin-top: 3px;"></i><div><span></span><span></span><span></span></div>';
        if (aiChatBody) {
            aiChatBody.appendChild(typingDiv);
            aiChatBody.scrollTop = aiChatBody.scrollHeight;
        }

        setTimeout(() => {
            if (typingDiv.parentNode) typingDiv.parentNode.removeChild(typingDiv);
            renderChatMessage("ai", reply);
        }, 700);
    }

    if (aiChatSendBtn && aiChatInput) {
        const sendMsg = () => {
            const text = aiChatInput.value.trim();
            if (text === "") return;
            renderChatMessage("user", text);
            aiChatInput.value = "";
            processAIResponse(text);
        };

        aiChatSendBtn.addEventListener("click", sendMsg);
        aiChatInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") sendMsg();
        });
    }

    if (aiSuggestions) {
        aiSuggestions.querySelectorAll("button").forEach(btn => {
            btn.addEventListener("click", () => {
                const prompt = btn.getAttribute("data-prompt");
                renderChatMessage("user", prompt);
                processAIResponse(prompt);
            });
        });
    }

    // 19. User Settings & Profile Modal Logic
    const settingsModal = document.getElementById("settingsModal");
    const openSettingsBtn = document.getElementById("openSettingsBtn");
    const userBoxClickable = document.getElementById("userBoxClickable");
    const headerCurrencyBtn = document.getElementById("headerCurrencyBtn");
    const mobileAvatar = document.getElementById("mobileAvatarInitials");
    const closeSettingsModal = document.getElementById("closeSettingsModal");
    const cancelSettingsBtn = document.getElementById("cancelSettingsBtn");
    const userSettingsForm = document.getElementById("userSettingsForm");
    const resetDemoDataBtn = document.getElementById("resetDemoDataBtn");

    function openSettings() {
        document.getElementById("settingsNameInput").value = currentUser.name || "";
        document.getElementById("settingsEmailInput").value = currentUser.email || "";
        document.getElementById("settingsCurrencySelect").value = activeCurrency;
        document.getElementById("settingsNewPassInput").value = "";
        if (settingsModal) settingsModal.style.display = "flex";
    }

    function closeSettings() {
        if (settingsModal) settingsModal.style.display = "none";
    }

    if (openSettingsBtn) openSettingsBtn.addEventListener("click", (e) => { e.stopPropagation(); openSettings(); });
    if (headerCurrencyBtn) headerCurrencyBtn.addEventListener("click", cycleCurrency);
    if (mobileAvatar) mobileAvatar.addEventListener("click", openSettings);
    if (closeSettingsModal) closeSettingsModal.addEventListener("click", closeSettings);
    if (cancelSettingsBtn) cancelSettingsBtn.addEventListener("click", closeSettings);

    if (userSettingsForm) {
        userSettingsForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const newName = document.getElementById("settingsNameInput").value.trim();
            const newEmail = document.getElementById("settingsEmailInput").value.trim();
            const newCurr = document.getElementById("settingsCurrencySelect").value;
            const newPass = document.getElementById("settingsNewPassInput").value.trim();

            if (!newName || !newEmail) {
                showToast("⚠️ Name and email are required.");
                return;
            }

            const submitBtn = userSettingsForm.querySelector('button[type="submit"]');
            const origText = submitBtn ? submitBtn.innerHTML : "";
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            }

            const payload = { name: newName, email: newEmail };
            if (newPass.length >= 4) {
                payload.password = newPass;
            }

            const res = await apiRequest("/auth/profile", {
                method: "PUT",
                body: JSON.stringify(payload)
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origText;
            }

            if (res && res.success) {
                currentUser = res.user || { name: newName, email: newEmail };
                activeCurrency = newCurr;
                renderUserInfo();
                updateCurrencyUI();
                refreshUI();
                closeSettings();
                showToast("Profile & preferences updated! ✨");
            } else {
                showToast("⚠️ " + (res?.error || res?.message || "Failed to update profile."));
            }
        });
    }

    // Reset Demo Data — Seeds fresh demo records on the backend
    if (resetDemoDataBtn) {
        resetDemoDataBtn.addEventListener("click", async () => {
            if (confirm("Reset all transactions, budgets, and savings goals back to default demo records?")) {
                const origHtml = resetDemoDataBtn.innerHTML;
                resetDemoDataBtn.disabled = true;
                resetDemoDataBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Resetting...';

                const res = await apiRequest("/auth/demo", { method: "POST" });
                resetDemoDataBtn.disabled = false;
                resetDemoDataBtn.innerHTML = origHtml;

                if (res && res.success) {
                    if (res.token) {
                        localStorage.setItem("finNestToken", res.token);
                    }
                    await loadDashboardData();
                    closeSettings();
                    showToast("Demo data successfully restored! 🔄");
                } else {
                    showToast("⚠️ " + (res?.error || res?.message || "Failed to reset demo data."));
                }
            }
        });
    }

    // 20. Notification Bell Panel
    const bellBtn = document.getElementById("bellBtn");
    const mobileBellBtn = document.getElementById("mobileBellBtn");

    function handleBellClick() {
        const activeWarnings = [];
        const categories = ["food", "shopping", "bills", "investment", "other"];

        categories.forEach(cat => {
            let spent = 0;
            transactions.forEach(t => {
                if (t.type === "expense" && t.category === cat) spent += Number(t.amount);
            });
            const limit = limits[cat] || 10000;
            if ((spent / limit) * 100 >= 85) {
                activeWarnings.push(`Budget alert for ${cat.toUpperCase()}: Spent ${formatCurrency(spent)} of ${formatCurrency(limit)} (${Math.round((spent/limit)*100)}%).`);
            }
        });

        showNotificationPanel(activeWarnings);
    }

    if (bellBtn) bellBtn.addEventListener("click", handleBellClick);
    if (mobileBellBtn) mobileBellBtn.addEventListener("click", handleBellClick);

    // 21. Logout logic — Clears JWT token and redirects to login
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("finNestToken");
            localStorage.removeItem("finNestSession");
            localStorage.removeItem("finNestUser");
            window.location.href = "login.html";
        });
    }

    // 22. Master UI Refresh Function
    function refreshUI() {
        updateCurrencyUI();
        updateSavingsGoalUI();
        updateDashboardMetrics();
        renderOverviewTxns();
        renderFullTxns();
        updateBudgetProgress();
        initLimitsVisuals();
        renderOverviewCharts();
    }

    // Initialize all components and load live data from backend API
    loadDashboardData();

    // Utility: Toast notification
    function showToast(message) {
        let toast = document.getElementById("dashToast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "dashToast";
            toast.style.cssText = `
                position: fixed; bottom: 30px; right: 30px; z-index: 99999;
                background: linear-gradient(135deg, #1e3a5f, #0f2744);
                border: 1px solid rgba(96,165,250,0.35);
                color: #fff; padding: 14px 22px; border-radius: 14px;
                font-size: 14px; font-weight: 500; font-family: 'Inter', sans-serif;
                display: flex; align-items: center; gap: 10px;
                box-shadow: 0 8px 32px rgba(0,0,0,0.45);
                transform: translateY(80px); opacity: 0;
                transition: transform 0.35s cubic-bezier(.175,.885,.32,1.275), opacity 0.3s ease;
            `;
            document.body.appendChild(toast);
        }
        toast.innerHTML = `<i class="fa-solid fa-circle-check" style="color:#34d399;"></i> ${message}`;
        toast.style.transition = "none";
        toast.style.transform = "translateY(80px)";
        toast.style.opacity = "0";
        setTimeout(() => {
            toast.style.transition = "transform 0.35s cubic-bezier(.175,.885,.32,1.275), opacity 0.3s ease";
            toast.style.transform = "translateY(0)";
            toast.style.opacity = "1";
        }, 20);
        clearTimeout(toast._hideTimer);
        toast._hideTimer = setTimeout(() => {
            toast.style.transform = "translateY(80px)";
            toast.style.opacity = "0";
        }, 3200);
    }

    // Utility: Notification panel
    function showNotificationPanel(warnings) {
        let panel = document.getElementById("notifPanel");
        if (!panel) {
            panel = document.createElement("div");
            panel.id = "notifPanel";
            panel.style.cssText = `
                position: fixed; top: 80px; right: 30px; z-index: 9999; width: 330px;
                background: rgba(15,23,42,0.96); backdrop-filter: blur(20px);
                border: 1px solid rgba(96,165,250,0.25); border-radius: 18px;
                box-shadow: 0 20px 60px rgba(0,0,0,0.6); padding: 20px;
                font-family: 'Inter', sans-serif; color: #e2e8f0;
                transform: translateY(-10px) scale(0.97); opacity: 0;
                transition: all 0.3s cubic-bezier(.175,.885,.32,1.275);
            `;
            document.body.appendChild(panel);
        }

        const hasWarnings = warnings.length > 0;
        const headerColor = hasWarnings ? "#f59e0b" : "#34d399";
        const headerIcon = hasWarnings ? "fa-triangle-exclamation" : "fa-circle-check";
        const headerText = hasWarnings ? `${warnings.length} Alert${warnings.length > 1 ? 's' : ''}` : "All Limits Clear";

        let warningHTML = hasWarnings
            ? warnings.map(w => `<div style="display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);"><i class="fa-solid fa-circle-dot" style="color:#f59e0b;margin-top:3px;font-size:10px;"></i><span style="font-size:12px;line-height:1.5;color:#cbd5e1;">${w}</span></div>`).join("")
            : `<div style="text-align:center;padding:16px 0;font-size:13px;color:#94a3b8;">You are well within all category limits. Keep up the great financial habits! 🎉</div>`;

        panel.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <i class="fa-solid ${headerIcon}" style="color:${headerColor};font-size:16px;"></i>
                    <span style="font-weight:700;font-size:15px;">${headerText}</span>
                </div>
                <button id="closeNotifPanel" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:18px;line-height:1;padding:0;">&times;</button>
            </div>
            ${warningHTML}
        `;

        panel.style.transition = "none";
        panel.style.transform = "translateY(-10px) scale(0.97)";
        panel.style.opacity = "0";

        setTimeout(() => {
            panel.style.transition = "all 0.3s cubic-bezier(.175,.885,.32,1.275)";
            panel.style.transform = "translateY(0) scale(1)";
            panel.style.opacity = "1";
        }, 20);

        document.getElementById("closeNotifPanel").addEventListener("click", () => {
            panel.style.transform = "translateY(-10px) scale(0.97)";
            panel.style.opacity = "0";
        });
    }

    // 23. Smart Category Auto-Detection Engine
    const txnTitleInput = document.getElementById("txnTitle");
    const txnCategorySelect = document.getElementById("txnCategory");
    const txnTypeSelect = document.getElementById("txnType");
    const smartPill = document.getElementById("smartCategoryPill");
    const smartPillText = document.getElementById("smartCategoryPillText");

    const SMART_KEYWORDS = [
        { cat: "food", type: "expense", label: "Food & Dining", keywords: ["swiggy", "zomato", "mcdonald", "kfc", "starbucks", "domino", "pizza", "burger", "restaurant", "dinner", "lunch", "breakfast", "cafe", "coffee", "grocery", "groceries", "supermarket", "blinkit", "zepto", "instamart", "food", "subway", "tea", "snack"] },
        { cat: "shopping", type: "expense", label: "Shopping", keywords: ["amazon", "flipkart", "myntra", "zara", "nike", "adidas", "h&m", "shopping", "shoes", "clothes", "electronics", "apple", "croma", "mall", "purchase", "store"] },
        { cat: "bills", type: "expense", label: "Bills & Utilities", keywords: ["netflix", "spotify", "hotstar", "prime", "rent", "electricity", "water", "wifi", "internet", "broadband", "bill", "recharge", "airtel", "jio", "gas", "maintenance", "power", "utility", "insurance"] },
        { cat: "investment", type: "income", label: "Investment Dividend", keywords: ["dividend", "interest", "stock return", "mutual fund return"] },
        { cat: "investment", type: "expense", label: "Investment", keywords: ["stock", "stocks", "mutual fund", "sip", "zerodha", "groww", "crypto", "bitcoin", "eth", "fd", "fixed deposit", "gold", "etf", "invest"] },
        { cat: "salary", type: "income", label: "Salary / Income", keywords: ["salary", "payroll", "bonus", "freelance", "client", "stipend", "incentive", "wages"] },
        { cat: "other", type: "expense", label: "Transport & Misc", keywords: ["uber", "ola", "rapido", "metro", "bus", "flight", "ticket", "petrol", "fuel", "diesel", "cab", "taxi", "toll", "hospital", "doctor", "medicine", "pharmacy", "clinic"] }
    ];

    if (txnTitleInput && txnCategorySelect && txnTypeSelect) {
        txnTitleInput.addEventListener("input", () => {
            const titleVal = txnTitleInput.value.toLowerCase().trim();
            if (titleVal.length < 3) {
                if (smartPill) smartPill.style.display = "none";
                return;
            }

            let matched = null;
            for (const item of SMART_KEYWORDS) {
                for (const kw of item.keywords) {
                    if (titleVal.includes(kw)) {
                        matched = item;
                        break;
                    }
                }
                if (matched) break;
            }

            if (matched) {
                txnCategorySelect.value = matched.cat;
                txnTypeSelect.value = matched.type;
                if (smartPill && smartPillText) {
                    smartPillText.innerText = `Auto-detected: ${matched.label}`;
                    smartPill.style.display = "inline-flex";
                }
            } else {
                if (smartPill) smartPill.style.display = "none";
            }
        });
    }

    // 24. Recurring Payment Checkbox Toggles
    const txnIsRecurringCheck = document.getElementById("txnIsRecurring");
    const txnRecurringIntervalSelect = document.getElementById("txnRecurringInterval");
    if (txnIsRecurringCheck && txnRecurringIntervalSelect) {
        txnIsRecurringCheck.addEventListener("change", () => {
            txnRecurringIntervalSelect.style.display = txnIsRecurringCheck.checked ? "inline-block" : "none";
        });
    }

    const editTxnIsRecurringCheck = document.getElementById("editTxnIsRecurring");
    const editTxnRecurringIntervalSelect = document.getElementById("editTxnRecurringInterval");
    if (editTxnIsRecurringCheck && editTxnRecurringIntervalSelect) {
        editTxnIsRecurringCheck.addEventListener("change", () => {
            editTxnRecurringIntervalSelect.style.display = editTxnIsRecurringCheck.checked ? "inline-block" : "none";
        });
    }

    // 25. Particle Confetti Animation & Celebration Modal
    function launchConfetti() {
        const canvas = document.getElementById("confettiCanvas");
        if (!canvas) return;
        canvas.style.display = "block";
        const ctx = canvas.getContext("2d");
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const pieces = [];
        const colors = ["#34d399", "#60a5fa", "#fbbf24", "#f472b6", "#a78bfa", "#38bdf8"];
        for (let i = 0; i < 160; i++) {
            pieces.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height - canvas.height,
                size: Math.random() * 8 + 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                speed: Math.random() * 3 + 2.5,
                angle: Math.random() * 360,
                spin: Math.random() * 0.2 - 0.1
            });
        }

        let frame = 0;
        function render() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            pieces.forEach(p => {
                p.y += p.speed;
                p.angle += p.spin;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.angle);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
                ctx.restore();
            });
            frame++;
            if (frame < 220) {
                requestAnimationFrame(render);
            } else {
                canvas.style.display = "none";
            }
        }
        requestAnimationFrame(render);
    }

    function showCelebrationModal(goalTitle) {
        launchConfetti();
        const modal = document.getElementById("celebrationModal");
        const msg = document.getElementById("celebrationGoalMsg");
        if (msg) msg.innerHTML = `You have reached 100% of your target for <strong>${goalTitle || 'Savings Goal'}</strong>! Outstanding commitment to your financial future.`;
        if (modal) modal.style.display = "flex";
    }

    const celebrationCloseBtn = document.getElementById("celebrationCloseBtn");
    if (celebrationCloseBtn) {
        celebrationCloseBtn.addEventListener("click", () => {
            const modal = document.getElementById("celebrationModal");
            if (modal) modal.style.display = "none";
        });
    }

    // 26. Theme Accent Switcher
    const THEMES = ["sapphire", "emerald", "cyberpunk"];
    let currentTheme = localStorage.getItem("finNestTheme") || "sapphire";
    function applyTheme(theme) {
        currentTheme = theme;
        document.body.setAttribute("data-theme", theme);
        localStorage.setItem("finNestTheme", theme);
    }
    applyTheme(currentTheme);

    function cycleTheme() {
        const nextIdx = (THEMES.indexOf(currentTheme) + 1) % THEMES.length;
        const nextTheme = THEMES[nextIdx];
        applyTheme(nextTheme);
        const names = { sapphire: "Sapphire Blue", emerald: "Emerald Green", cyberpunk: "Cyberpunk Violet" };
        showToast(`Switched theme accent to ${names[nextTheme]} 🎨`);
    }

    const themeAccentBtn = document.getElementById("themeAccentBtn");
    const mobileThemeBtn = document.getElementById("mobileThemeBtn");
    if (themeAccentBtn) themeAccentBtn.addEventListener("click", cycleTheme);
    if (mobileThemeBtn) mobileThemeBtn.addEventListener("click", cycleTheme);

});



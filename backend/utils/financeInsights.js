/**
 * Pure financial intelligence utilities for Safe-to-Spend, Upcoming Bills,
 * Debt Payoff projections, Split balances, and the 0-100 Financial Health Score.
 */

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function parseDateUTC(dateStr) {
    if (typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const [y, m, d] = dateStr.split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d));
    }
    const d = new Date(dateStr || Date.now());
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function formatDateYMD(date) {
    return date.toISOString().split("T")[0];
}

/**
 * Computes the next occurrence date on or after `refDate` for a recurring transaction.
 */
function getNextOccurrenceDate(startDateStr, interval, refDate) {
    const start = parseDateUTC(startDateStr);
    const ref = new Date(Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate()));
    let next = new Date(start.getTime());

    if (interval === "weekly") {
        if (next < ref) {
            const diffDays = Math.ceil((ref - next) / (1000 * 60 * 60 * 24));
            const weeksToAdd = Math.ceil(diffDays / 7);
            next.setUTCDate(next.getUTCDate() + weeksToAdd * 7);
        }
        return next;
    }

    if (interval === "yearly") {
        while (next < ref) {
            next.setUTCFullYear(next.getUTCFullYear() + 1);
        }
        return next;
    }

    // Default: monthly
    const anchorDay = start.getUTCDate();
    while (next < ref) {
        next.setUTCMonth(next.getUTCMonth() + 1, 1);
        const daysInTargetMonth = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
        next.setUTCDate(Math.min(anchorDay, daysInTargetMonth));
    }
    return next;
}

/**
 * Simulates months and total interest for a list of debts under a given ordering strategy.
 */
function simulatePayoff(debts, strategy = "avalanche", extraMonthly = 0) {
    const active = (debts || [])
        .filter((d) => Number(d.remainingBalance) > 0)
        .map((d) => ({
            name: d.name,
            balance: Number(d.remainingBalance),
            rateMonthly: (Number(d.interestRate) || 0) / 100 / 12,
            emi: Math.max(1, Number(d.emiAmount) || 0)
        }));

    if (active.length === 0) {
        return { months: 0, totalInterest: 0, order: [] };
    }

    const sorted = [...active].sort((a, b) =>
        strategy === "snowball" ? a.balance - b.balance : b.rateMonthly - a.rateMonthly
    );
    const order = sorted.map((d) => d.name);

    let months = 0;
    let totalInterest = 0;
    const MAX_MONTHS = 360;

    while (sorted.some((d) => d.balance > 0.01) && months < MAX_MONTHS) {
        months++;
        let extraPool = Math.max(0, Number(extraMonthly) || 0);

        for (const item of sorted) {
            if (item.balance <= 0.01) {
                extraPool += item.emi;
                continue;
            }
            const interest = item.balance * item.rateMonthly;
            totalInterest += interest;
            item.balance += interest;

            const payment = Math.min(item.balance, item.emi);
            item.balance -= payment;
            if (item.balance <= 0.01) {
                extraPool += Math.max(0, item.emi - payment);
                item.balance = 0;
            }
        }

        if (extraPool > 0) {
            for (const item of sorted) {
                if (item.balance <= 0.01) continue;
                const apply = Math.min(item.balance, extraPool);
                item.balance -= apply;
                extraPool -= apply;
                if (item.balance <= 0.01) item.balance = 0;
                if (extraPool <= 0.01) break;
            }
        }
    }

    return {
        months,
        totalInterest: round2(totalInterest),
        order
    };
}

/**
 * Computes comprehensive Safe-to-Spend, Upcoming Bills, Split/Debt summaries,
 * and a 0-100 Financial Health Score.
 */
function computeFinancialInsights({
    transactions = [],
    limits = {},
    savingsGoal = { title: "Savings Goal", target: 100000, current: 0 },
    debts = [],
    splits = [],
    now = new Date()
} = {}) {
    const refUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const currentYear = refUTC.getUTCFullYear();
    const currentMonth = refUTC.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();
    const dayOfMonth = refUTC.getUTCDate();
    const daysRemainingInMonth = Math.max(1, daysInMonth - dayOfMonth + 1);

    let totalIncome = 0;
    let totalExpense = 0;
    let monthlyIncome = 0;
    let monthlyExpense = 0;
    const categorySpend = {};
    const recurringExpenses = [];

    for (const txn of transactions) {
        const amt = Number(txn.amount) || 0;
        const tDate = parseDateUTC(txn.date);
        const isCurrentMonth = tDate.getUTCFullYear() === currentYear && tDate.getUTCMonth() === currentMonth;

        if (txn.type === "income") {
            totalIncome += amt;
            if (isCurrentMonth) monthlyIncome += amt;
        } else {
            totalExpense += amt;
            if (isCurrentMonth) {
                monthlyExpense += amt;
                const cat = (txn.category || "other").toLowerCase();
                categorySpend[cat] = (categorySpend[cat] || 0) + amt;
            }
            if (txn.isRecurring && txn.recurringInterval && txn.recurringInterval !== "none") {
                recurringExpenses.push(txn);
            }
        }
    }

    // Fallback to all-time totals if no transactions exist in current calendar month (e.g. demo data)
    const activeIncome = monthlyIncome > 0 ? monthlyIncome : totalIncome;
    const activeExpense = monthlyExpense > 0 ? monthlyExpense : totalExpense;

    if (monthlyExpense === 0 && totalExpense > 0) {
        for (const txn of transactions) {
            if (txn.type === "expense") {
                const cat = (txn.category || "other").toLowerCase();
                categorySpend[cat] = (categorySpend[cat] || 0) + (Number(txn.amount) || 0);
            }
        }
    }

    // Upcoming bills within next 14 days (from recurring transactions + active debt EMIs)
    const upcomingBills = [];
    let recurringMonthlyTotal = 0;

    for (const txn of recurringExpenses) {
        const amt = Number(txn.amount) || 0;
        if (txn.recurringInterval === "weekly") recurringMonthlyTotal += amt * 4.33;
        else if (txn.recurringInterval === "yearly") recurringMonthlyTotal += amt / 12;
        else recurringMonthlyTotal += amt;

        const nextDate = getNextOccurrenceDate(txn.date, txn.recurringInterval, refUTC);
        const daysUntilDue = Math.round((nextDate - refUTC) / (1000 * 60 * 60 * 24));
        if (daysUntilDue >= 0 && daysUntilDue <= 14) {
            upcomingBills.push({
                id: txn.id || (txn._id ? String(txn._id) : undefined),
                title: txn.title,
                category: txn.category || "bills",
                amount: round2(amt),
                interval: txn.recurringInterval,
                dueDate: formatDateYMD(nextDate),
                daysUntilDue,
                source: "recurring"
            });
        }
    }

    for (const debt of debts) {
        if ((Number(debt.remainingBalance) || 0) <= 0) continue;
        const dueDay = Math.min(28, Math.max(1, Number(debt.dueDay) || 5));
        let nextDebtDate = new Date(Date.UTC(currentYear, currentMonth, dueDay));
        if (nextDebtDate < refUTC) {
            nextDebtDate = new Date(Date.UTC(currentYear, currentMonth + 1, dueDay));
        }
        const daysUntilDue = Math.round((nextDebtDate - refUTC) / (1000 * 60 * 60 * 24));
        if (daysUntilDue >= 0 && daysUntilDue <= 14) {
            upcomingBills.push({
                id: debt.id || (debt._id ? String(debt._id) : undefined),
                title: `${debt.name} (EMI)`,
                category: "bills",
                amount: round2(Number(debt.emiAmount) || 0),
                interval: "monthly",
                dueDate: formatDateYMD(nextDebtDate),
                daysUntilDue,
                source: "debt"
            });
        }
    }

    upcomingBills.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

    // Reserve upcoming bills within remainder of current month
    const reservedUpcomingBills = upcomingBills
        .filter((b) => b.daysUntilDue <= daysRemainingInMonth && b.daysUntilDue > 0)
        .reduce((sum, b) => sum + b.amount, 0);

    const netBalance = totalIncome - totalExpense;
    const surplus = activeIncome - activeExpense;
    const goalRemaining = Math.max(0, (Number(savingsGoal.target) || 0) - (Number(savingsGoal.current) || 0));
    const suggestedGoalReserve = activeIncome > 0 && goalRemaining > 0
        ? Math.min(goalRemaining, activeIncome * 0.1)
        : 0;

    const safeToSpendRemainingMonth = Math.max(0, surplus - reservedUpcomingBills - suggestedGoalReserve);
    const safeToSpendToday = round2(safeToSpendRemainingMonth / daysRemainingInMonth);

    // Split balances
    let owedToMe = 0;
    let iOwe = 0;
    for (const split of splits) {
        const unsettled = (split.participants || []).filter((p) => !p.settled);
        const unsettledSum = unsettled.reduce((sum, p) => sum + (Number(p.shareAmount) || 0), 0);
        if (split.paidBy === "me") {
            owedToMe += unsettledSum;
        } else {
            // When someone else paid, user owes their share (first participant represents user's share or split share)
            const myShare = unsettled[0] ? Number(unsettled[0].shareAmount) || 0 : 0;
            iOwe += myShare;
        }
    }

    // Debt summary + Avalanche vs Snowball comparison
    let totalDebtRemaining = 0;
    let totalMonthlyEmi = 0;
    for (const d of debts) {
        totalDebtRemaining += Math.max(0, Number(d.remainingBalance) || 0);
        if ((Number(d.remainingBalance) || 0) > 0) {
            totalMonthlyEmi += Math.max(0, Number(d.emiAmount) || 0);
        }
    }
    const avalanche = simulatePayoff(debts, "avalanche", 0);
    const snowball = simulatePayoff(debts, "snowball", 0);

    // Financial Health Score (0 - 100)
    const savingsRate = activeIncome > 0 ? Math.max(0, ((activeIncome - activeExpense) / activeIncome) * 100) : 0;
    const savingsRateScore = Math.min(35, Math.round((savingsRate / 30) * 35));

    const trackedCategories = ["food", "shopping", "bills", "investment", "other"];
    let withinBudgetCount = 0;
    let overBudgetCount = 0;
    for (const cat of trackedCategories) {
        const limit = Number(limits[cat]) || 10000;
        const spent = categorySpend[cat] || 0;
        if (spent <= limit) withinBudgetCount++;
        else overBudgetCount++;
    }
    const budgetAdherenceScore = Math.round((withinBudgetCount / trackedCategories.length) * 25);

    const goalPct = (Number(savingsGoal.target) || 0) > 0
        ? Math.min(1, (Number(savingsGoal.current) || 0) / Number(savingsGoal.target))
        : 0;
    const monthlyBurn = Math.max(1, activeExpense);
    const runwayMonths = round2(Math.max(0, netBalance) / monthlyBurn);
    const runwayFactor = Math.min(1, runwayMonths / 3);
    const emergencyRunwayScore = Math.round(((goalPct * 0.5) + (runwayFactor * 0.5)) * 25);

    const monthlyCommitments = recurringMonthlyTotal + totalMonthlyEmi;
    const commitmentRatio = activeIncome > 0 ? monthlyCommitments / activeIncome : (monthlyCommitments > 0 ? 1 : 0);
    const debtRatioScore = Math.max(0, Math.min(15, Math.round((1 - Math.min(1, commitmentRatio / 0.6)) * 15)));

    const totalScore = Math.max(0, Math.min(100, savingsRateScore + budgetAdherenceScore + emergencyRunwayScore + debtRatioScore));
    const grade = totalScore >= 85 ? "Excellent"
        : totalScore >= 70 ? "Good"
            : totalScore >= 50 ? "Fair"
                : "Needs Attention";

    const tips = [];
    if (savingsRate < 20) tips.push("Aim to save at least 20% of your monthly income by trimming discretionary spending.");
    if (overBudgetCount > 0) tips.push(`${overBudgetCount} budget ${overBudgetCount === 1 ? "category is" : "categories are"} currently over your monthly limit.`);
    if (totalDebtRemaining > 0 && avalanche.totalInterest > 0) {
        const interestDiff = round2(Math.max(0, snowball.totalInterest - avalanche.totalInterest));
        tips.push(
            interestDiff > 0
                ? `Avalanche payoff saves ${round2(interestDiff)} in interest vs. Snowball.`
                : `Pay down ${avalanche.order[0] || "your highest-APR debt"} first to reduce interest cost.`
        );
    }
    if (tips.length === 0) tips.push("Strong cashflow discipline — keep automating contributions to your savings goal.");

    return {
        monthlyIncome: round2(activeIncome),
        monthlyExpense: round2(activeExpense),
        monthlySurplus: round2(surplus),
        netBalance: round2(netBalance),
        savingsRate: round2(savingsRate),
        daysInMonth,
        daysRemainingInMonth,
        recurringMonthlyTotal: round2(recurringMonthlyTotal),
        reservedUpcomingBills: round2(reservedUpcomingBills),
        safeToSpendRemainingMonth: round2(safeToSpendRemainingMonth),
        safeToSpendToday,
        upcomingBills,
        categorySpend,
        splitSummary: {
            owedToMe: round2(owedToMe),
            iOwe: round2(iOwe),
            netSplitBalance: round2(owedToMe - iOwe)
        },
        debtSummary: {
            totalRemaining: round2(totalDebtRemaining),
            totalMonthlyEmi: round2(totalMonthlyEmi),
            avalanche,
            snowball
        },
        healthScore: {
            score: totalScore,
            grade,
            runwayMonths,
            breakdown: {
                savingsRateScore,
                budgetAdherenceScore,
                emergencyRunwayScore,
                debtRatioScore
            },
            tips
        }
    };
}

module.exports = {
    computeFinancialInsights,
    simulatePayoff,
    getNextOccurrenceDate
};

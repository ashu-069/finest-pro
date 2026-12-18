const express = require("express");
const authMiddleware = require("../middleware/auth");
const config = require("../config/env");
const { validate, aiChatSchema } = require("../middleware/validate");
const { computeFinancialInsights } = require("../utils/financeInsights");
const { loadUserFinancialContext } = require("./insights");

const router = express.Router();
router.use(authMiddleware);

const CURRENCY_SYMBOLS = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };

function fmt(amount, currency = "INR") {
    const sym = CURRENCY_SYMBOLS[currency] || "₹";
    const num = Math.round((Number(amount) || 0) * 100) / 100;
    return `${sym}${num.toLocaleString("en-IN")}`;
}

/**
 * Built-in deterministic financial reasoning engine used when no external LLM key
 * is configured (or as a reliable fallback).
 */
function generateContextualReply(message, ctx, insights, currency = "INR") {
    const q = String(message || "").toLowerCase();
    const { limits, savingsGoal } = ctx;
    const {
        monthlyIncome,
        monthlyExpense,
        monthlySurplus,
        netBalance,
        savingsRate,
        safeToSpendToday,
        daysRemainingInMonth,
        reservedUpcomingBills,
        upcomingBills,
        categorySpend,
        splitSummary,
        debtSummary,
        healthScore
    } = insights;

    // 1. "Can I afford X?" purchase impact simulator
    const affordMatch = q.match(/(?:afford|buy|spend|purchase|cost|worth)\D*([0-9][0-9,]*(?:\.\d{1,2})?)/i);
    if (affordMatch || q.includes("can i afford") || q.includes("can i buy")) {
        const purchaseAmt = affordMatch ? parseFloat(affordMatch[1].replace(/,/g, "")) : 0;
        if (purchaseAmt > 0) {
            const newSurplus = monthlySurplus - purchaseAmt;
            const daysOfAllowance = safeToSpendToday > 0 ? Math.round((purchaseAmt / safeToSpendToday) * 10) / 10 : 0;
            const canAfford = purchaseAmt <= insights.safeToSpendRemainingMonth && newSurplus >= 0;

            return {
                mode: "reasoning-engine",
                reply: canAfford
                    ? `Yes — spending ${fmt(purchaseAmt, currency)} fits within your remaining Safe-to-Spend budget (${fmt(insights.safeToSpendRemainingMonth, currency)}), though it equals about ${daysOfAllowance} days of your daily allowance (${fmt(safeToSpendToday, currency)}/day). Remaining monthly surplus after this purchase would be ${fmt(newSurplus, currency)}.`
                    : `Hold off if possible. ${fmt(purchaseAmt, currency)} exceeds your uncommitted Safe-to-Spend balance (${fmt(insights.safeToSpendRemainingMonth, currency)}) after reserving ${fmt(reservedUpcomingBills, currency)} for upcoming bills. Buying it now would leave your monthly cashflow at ${fmt(newSurplus, currency)}.`
            };
        }
    }

    // 2. Safe to spend / daily budget / upcoming bills
    if (q.includes("safe") || q.includes("today") || q.includes("upcoming") || q.includes("bill") || q.includes("recurring") || q.includes("subscription")) {
        const billsList = upcomingBills.slice(0, 4).map((b) =>
            `• ${b.title}: ${fmt(b.amount, currency)} (${b.daysUntilDue === 0 ? "due today" : `in ${b.daysUntilDue}d`})`
        ).join("\n");

        return {
            mode: "reasoning-engine",
            reply: `Your Safe-to-Spend today is ${fmt(safeToSpendToday, currency)} across the ${daysRemainingInMonth} days left this month (after reserving ${fmt(reservedUpcomingBills, currency)} for upcoming bills).\n\n${upcomingBills.length > 0 ? `Upcoming bills (next 14 days):\n${billsList}` : "No recurring bills or EMIs due in the next 14 days."}`
        };
    }

    // 3. Health score / audit / habits / cut
    if (q.includes("health") || q.includes("score") || q.includes("habit") || q.includes("cut") || q.includes("analyze")) {
        const topCat = Object.entries(categorySpend).sort((a, b) => b[1] - a[1])[0];
        const b = healthScore.breakdown;
        return {
            mode: "reasoning-engine",
            reply: `Your Financial Health Score is ${healthScore.score}/100 (${healthScore.grade}).\n• Savings Rate: ${b.savingsRateScore}/35 (${savingsRate}%)\n• Budget Adherence: ${b.budgetAdherenceScore}/25\n• Emergency Runway & Goal: ${b.emergencyRunwayScore}/25 (${healthScore.runwayMonths} mo runway)\n• Debt & Fixed Ratio: ${b.debtRatioScore}/15\n\n${topCat ? `Highest spend category: ${topCat[0].toUpperCase()} (${fmt(topCat[1], currency)}). ` : ""}${healthScore.tips[0] || ""}`
        };
    }

    // 4. Debt / EMI payoff
    if (q.includes("debt") || q.includes("loan") || q.includes("emi") || q.includes("credit card")) {
        if (debtSummary.totalRemaining <= 0) {
            return {
                mode: "reasoning-engine",
                reply: "You currently have no active loans or credit card balances logged in Debt & EMI Tracker. Great position to direct surplus toward your savings goal!"
            };
        }
        const av = debtSummary.avalanche;
        const sn = debtSummary.snowball;
        const saved = Math.max(0, sn.totalInterest - av.totalInterest);
        return {
            mode: "reasoning-engine",
            reply: `Total active debt: ${fmt(debtSummary.totalRemaining, currency)} (${fmt(debtSummary.totalMonthlyEmi, currency)}/mo in EMIs).\n• Avalanche (highest APR first): ${av.months} months, ${fmt(av.totalInterest, currency)} interest — priority: ${av.order[0] || "N/A"}.\n• Snowball (smallest balance first): ${sn.months} months, ${fmt(sn.totalInterest, currency)} interest.${saved > 0 ? `\n\nTip: Avalanche saves you ${fmt(saved, currency)} in interest.` : ""}`
        };
    }

    // 5. Splits / friends / owe
    if (q.includes("split") || q.includes("owe") || q.includes("friend")) {
        return {
            mode: "reasoning-engine",
            reply: `Split Expense Balance:\n• Owed to you: ${fmt(splitSummary.owedToMe, currency)}\n• You owe others: ${fmt(splitSummary.iOwe, currency)}\n• Net split balance: ${splitSummary.netSplitBalance >= 0 ? "+" : ""}${fmt(splitSummary.netSplitBalance, currency)}`
        };
    }

    // 6. Category budgets
    for (const cat of ["food", "shopping", "bills", "investment"]) {
        if (q.includes(cat)) {
            const spent = categorySpend[cat] || 0;
            const limit = limits[cat] || 10000;
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            return {
                mode: "reasoning-engine",
                reply: `${cat.toUpperCase()} budget: spent ${fmt(spent, currency)} of ${fmt(limit, currency)} (${pct}%). ${spent > limit ? `Over limit by ${fmt(spent - limit, currency)}.` : `Remaining: ${fmt(limit - spent, currency)}.`}`
            };
        }
    }

    // 7. Savings goal & forecast
    if (q.includes("forecast") || q.includes("saving") || q.includes("goal")) {
        const remainingGoal = Math.max(0, (savingsGoal.target || 0) - (savingsGoal.current || 0));
        const monthlyContrib = monthlySurplus > 0 ? monthlySurplus * 0.5 : 0;
        const estMonths = monthlyContrib > 0 ? Math.ceil(remainingGoal / monthlyContrib) : null;
        return {
            mode: "reasoning-engine",
            reply: `${savingsGoal.title}: ${fmt(savingsGoal.current, currency)} of ${fmt(savingsGoal.target, currency)} (${fmt(remainingGoal, currency)} remaining).\nMonthly surplus is ${fmt(monthlySurplus, currency)} (${savingsRate}% savings rate). ${estMonths ? `Saving 50% of surplus (${fmt(monthlyContrib, currency)}/mo) completes your goal in ~${estMonths} month(s).` : "Increase your monthly surplus to speed up goal completion."}`
        };
    }

    // Default executive summary
    return {
        mode: "reasoning-engine",
        reply: `Financial Snapshot:\n• Net Balance: ${fmt(netBalance, currency)} | Monthly Income: ${fmt(monthlyIncome, currency)} | Expenses: ${fmt(monthlyExpense, currency)}\n• Safe-to-Spend Today: ${fmt(safeToSpendToday, currency)}\n• Financial Health Score: ${healthScore.score}/100 (${healthScore.grade})\n\nTry asking: "Can I afford 5000 today?", "What are my upcoming bills?", "How is my health score?", or "How fast can I pay off my debt?"`
    };
}

async function queryExternalLLMIfConfigured(userMessage, summaryContext) {
    const systemPrompt = `You are FinNest's personal finance advisor. Answer concisely, practically, and accurately using ONLY the user's real financial snapshot below. Never invent numbers. Keep responses under 140 words with clear bullet points.\n\nSnapshot JSON:\n${JSON.stringify(summaryContext)}`;

    if (config.GEMINI_API_KEY) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.AI_MODEL)}:generateContent?key=${encodeURIComponent(config.GEMINI_API_KEY)}`;
        const resp = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\nUser Question: ${userMessage}` }] }]
            })
        });
        if (resp.ok) {
            const json = await resp.json();
            const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) return { reply: text.trim(), mode: "gemini" };
        }
    }

    if (config.OPENAI_API_KEY) {
        const resp = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${config.OPENAI_API_KEY}`
            },
            body: JSON.stringify({
                model: process.env.OPENAI_MODEL || "gpt-4o-mini",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userMessage }
                ],
                temperature: 0.3
            })
        });
        if (resp.ok) {
            const json = await resp.json();
            const text = json?.choices?.[0]?.message?.content;
            if (text) return { reply: text.trim(), mode: "openai" };
        }
    }

    return null;
}

/**
 * @route   POST /api/ai/chat
 * @desc    Context-aware AI financial advisor powered by live user ledger & insights
 */
router.post("/chat", validate(aiChatSchema), async (req, res, next) => {
    try {
        const { message, currency = "INR" } = req.body;
        const ctx = await loadUserFinancialContext(req.user.id);
        const insights = computeFinancialInsights(ctx);

        const summaryContext = {
            currency,
            monthlyIncome: insights.monthlyIncome,
            monthlyExpense: insights.monthlyExpense,
            monthlySurplus: insights.monthlySurplus,
            netBalance: insights.netBalance,
            savingsRatePct: insights.savingsRate,
            safeToSpendToday: insights.safeToSpendToday,
            daysRemainingInMonth: insights.daysRemainingInMonth,
            reservedUpcomingBills: insights.reservedUpcomingBills,
            upcomingBills: insights.upcomingBills,
            categorySpend: insights.categorySpend,
            budgetLimits: ctx.limits,
            savingsGoal: ctx.savingsGoal,
            splitSummary: insights.splitSummary,
            debtSummary: insights.debtSummary,
            healthScore: insights.healthScore
        };

        let result = null;
        try {
            result = await queryExternalLLMIfConfigured(message, summaryContext);
        } catch (llmErr) {
            console.warn("[AI Chat] External LLM fallback triggered:", llmErr.message);
        }

        if (!result) {
            result = generateContextualReply(message, ctx, insights, currency);
        }

        return res.status(200).json({
            success: true,
            mode: result.mode,
            reply: result.reply,
            insights: {
                safeToSpendToday: insights.safeToSpendToday,
                healthScore: insights.healthScore.score,
                healthGrade: insights.healthScore.grade
            }
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
module.exports.generateContextualReply = generateContextualReply;

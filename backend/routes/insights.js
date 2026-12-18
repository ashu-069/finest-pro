const express = require("express");
const Transaction = require("../models/Transaction");
const Budget = require("../models/Budget");
const SavingsGoal = require("../models/SavingsGoal");
const Debt = require("../models/Debt");
const SplitExpense = require("../models/SplitExpense");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const { validate, alertPreferencesSchema } = require("../middleware/validate");
const { computeFinancialInsights } = require("../utils/financeInsights");
const { sendEmail } = require("../utils/sendEmail");
const { sendSms } = require("../utils/sms");

const router = express.Router();
router.use(authMiddleware);

async function loadUserFinancialContext(userId) {
    const [transactions, budgetDocs, goalDoc, debts, splits] = await Promise.all([
        Transaction.find({ user: userId }).sort({ date: -1 }),
        Budget.find({ user: userId }),
        SavingsGoal.findOne({ user: userId }),
        Debt.find({ user: userId }),
        SplitExpense.find({ user: userId })
    ]);

    const limits = { food: 15000, shopping: 10000, bills: 20000, investment: 25000, other: 8000 };
    budgetDocs.forEach((b) => {
        limits[b.category] = b.limit;
    });

    const savingsGoal = goalDoc
        ? { title: goalDoc.title, target: goalDoc.target, current: goalDoc.current }
        : { title: "Emergency Fund", target: 100000, current: 0 };

    return { transactions, limits, savingsGoal, debts, splits };
}

/**
 * @route   GET /api/insights/summary
 * @desc    Returns Safe-to-Spend, Upcoming Bills, Split/Debt summary, and Health Score
 */
router.get("/summary", async (req, res, next) => {
    try {
        const ctx = await loadUserFinancialContext(req.user.id);
        const insights = computeFinancialInsights(ctx);
        return res.status(200).json({
            success: true,
            data: insights
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/insights/alert-preferences
 * @desc    Get user's budget & bill notification preferences
 */
router.get("/alert-preferences", async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }
        return res.status(200).json({
            success: true,
            preferences: {
                emailBudgetAlerts: user.alertPreferences?.emailBudgetAlerts ?? true,
                smsBillReminders: user.alertPreferences?.smsBillReminders ?? false
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   PUT /api/insights/alert-preferences
 * @desc    Update user's email/SMS alert preferences
 */
router.put("/alert-preferences", validate(alertPreferencesSchema), async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }

        if (!user.alertPreferences) user.alertPreferences = {};
        if (req.body.emailBudgetAlerts !== undefined) {
            user.alertPreferences.emailBudgetAlerts = req.body.emailBudgetAlerts;
        }
        if (req.body.smsBillReminders !== undefined) {
            user.alertPreferences.smsBillReminders = req.body.smsBillReminders;
        }

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Alert preferences saved.",
            preferences: user.alertPreferences
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/insights/send-alerts
 * @desc    Evaluate budget overages (>=85%) & due bills (<=48h) and dispatch email/SMS digest
 */
router.post("/send-alerts", async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found." });
        }

        const ctx = await loadUserFinancialContext(req.user.id);
        const insights = computeFinancialInsights(ctx);

        const alerts = [];
        for (const [cat, limit] of Object.entries(ctx.limits)) {
            const spent = insights.categorySpend[cat] || 0;
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            if (pct >= 85) {
                alerts.push(`Budget alert: ${cat.toUpperCase()} is at ${pct}% (${spent} / ${limit}).`);
            }
        }

        const dueSoon = insights.upcomingBills.filter((b) => b.daysUntilDue <= 2);
        dueSoon.forEach((b) => {
            alerts.push(`Upcoming bill: ${b.title} (${b.amount}) due in ${b.daysUntilDue === 0 ? "today" : `${b.daysUntilDue} day(s)`}.`);
        });

        if (alerts.length === 0) {
            alerts.push(`All clear! Safe-to-Spend today: ${insights.safeToSpendToday}. Financial Health Score: ${insights.healthScore.score}/100.`);
        }

        const deliveries = [];
        const digestBody = `FinNest Smart Digest for ${user.name}:\n\n- ${alerts.join("\n- ")}`;

        if (user.alertPreferences?.emailBudgetAlerts !== false && user.email) {
            try {
                await sendEmail({
                    to: user.email,
                    subject: "FinNest Smart Budget & Bill Alert",
                    text: digestBody
                });
                deliveries.push("email");
            } catch (emailErr) {
                console.warn("[Alerts] Email dispatch failed:", emailErr.message);
            }
        }

        if (user.alertPreferences?.smsBillReminders && user.phone && user.phoneVerified) {
            try {
                await sendSms(user.phone, `FinNest Alert: ${alerts[0]}`);
                deliveries.push("sms");
            } catch (smsErr) {
                console.warn("[Alerts] SMS dispatch failed:", smsErr.message);
            }
        }

        return res.status(200).json({
            success: true,
            alerts,
            deliveries,
            message: deliveries.length > 0
                ? `Alert digest dispatched via ${deliveries.join(" & ")}.`
                : "Alert summary generated (enable email/SMS alerts to receive notifications)."
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
module.exports.loadUserFinancialContext = loadUserFinancialContext;

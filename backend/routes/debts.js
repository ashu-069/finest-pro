const express = require("express");
const Debt = require("../models/Debt");
const Transaction = require("../models/Transaction");
const authMiddleware = require("../middleware/auth");
const { validate, createDebtSchema, debtPaymentSchema } = require("../middleware/validate");
const { simulatePayoff } = require("../utils/financeInsights");

const router = express.Router();
router.use(authMiddleware);

/**
 * @route   GET /api/debts
 * @desc    Get all debts/EMIs plus Avalanche vs Snowball payoff comparison
 */
router.get("/", async (req, res, next) => {
    try {
        const extraMonthly = Math.max(0, Number(req.query.extra) || 0);
        const debts = await Debt.find({ user: req.user.id }).sort({ interestRate: -1, remainingBalance: 1 });

        const totalRemaining = debts.reduce((sum, d) => sum + (Number(d.remainingBalance) || 0), 0);
        const totalMonthlyEmi = debts
            .filter((d) => (Number(d.remainingBalance) || 0) > 0)
            .reduce((sum, d) => sum + (Number(d.emiAmount) || 0), 0);

        const avalanche = simulatePayoff(debts, "avalanche", extraMonthly);
        const snowball = simulatePayoff(debts, "snowball", extraMonthly);

        return res.status(200).json({
            success: true,
            summary: {
                totalRemaining: Math.round(totalRemaining * 100) / 100,
                totalMonthlyEmi: Math.round(totalMonthlyEmi * 100) / 100,
                avalanche,
                snowball
            },
            data: debts
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/debts
 * @desc    Create a new loan, credit card, or EMI entry
 */
router.post("/", validate(createDebtSchema), async (req, res, next) => {
    try {
        const { name, type, principal, remainingBalance, interestRate, emiAmount, dueDay } = req.body;
        const debt = new Debt({
            user: req.user.id,
            name,
            type: type || "loan",
            principal: Number(principal),
            remainingBalance: remainingBalance !== undefined ? Number(remainingBalance) : Number(principal),
            interestRate: interestRate !== undefined ? Number(interestRate) : 0,
            emiAmount: Number(emiAmount),
            dueDay: dueDay || 5
        });

        await debt.save();

        return res.status(201).json({
            success: true,
            message: "Debt / EMI added successfully.",
            data: debt
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   PATCH /api/debts/:id/pay
 * @desc    Record an EMI or extra payment against a debt
 */
router.patch("/:id/pay", validate(debtPaymentSchema), async (req, res, next) => {
    try {
        const debt = await Debt.findOne({ _id: req.params.id, user: req.user.id });
        if (!debt) {
            return res.status(404).json({
                success: false,
                error: "Debt record not found."
            });
        }

        const payAmt = Number(req.body.amount);
        const applied = Math.min(debt.remainingBalance, payAmt);
        debt.remainingBalance = Math.max(0, Math.round((debt.remainingBalance - applied) * 100) / 100);
        await debt.save();

        let loggedTransaction = null;
        if (req.body.logTransaction !== false && applied > 0) {
            loggedTransaction = new Transaction({
                user: req.user.id,
                title: `${debt.name} Payment`,
                category: "bills",
                type: "expense",
                amount: applied,
                date: new Date().toISOString().split("T")[0],
                isRecurring: false,
                recurringInterval: "none"
            });
            await loggedTransaction.save();
        }

        return res.status(200).json({
            success: true,
            message: debt.remainingBalance === 0
                ? `${debt.name} is completely paid off!`
                : "Payment recorded successfully.",
            data: debt,
            transaction: loggedTransaction
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   DELETE /api/debts/:id
 * @desc    Delete a debt record
 */
router.delete("/:id", async (req, res, next) => {
    try {
        const deleted = await Debt.findOneAndDelete({ _id: req.params.id, user: req.user.id });
        if (!deleted) {
            return res.status(404).json({
                success: false,
                error: "Debt record not found."
            });
        }
        return res.status(200).json({
            success: true,
            message: "Debt record deleted.",
            deletedId: req.params.id
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

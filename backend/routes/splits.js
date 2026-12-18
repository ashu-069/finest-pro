const express = require("express");
const SplitExpense = require("../models/SplitExpense");
const authMiddleware = require("../middleware/auth");
const { validate, createSplitSchema } = require("../middleware/validate");

const router = express.Router();
router.use(authMiddleware);

/**
 * @route   GET /api/splits
 * @desc    List all split expenses for the logged-in user + totals
 */
router.get("/", async (req, res, next) => {
    try {
        const splits = await SplitExpense.find({ user: req.user.id }).sort({ date: -1, createdAt: -1 });
        let owedToMe = 0;
        let iOwe = 0;

        splits.forEach((split) => {
            const unsettled = (split.participants || []).filter((p) => !p.settled);
            const sum = unsettled.reduce((s, p) => s + (Number(p.shareAmount) || 0), 0);
            if (split.paidBy === "me") owedToMe += sum;
            else iOwe += unsettled[0] ? Number(unsettled[0].shareAmount) || 0 : 0;
        });

        return res.status(200).json({
            success: true,
            summary: {
                owedToMe: Math.round(owedToMe * 100) / 100,
                iOwe: Math.round(iOwe * 100) / 100,
                netBalance: Math.round((owedToMe - iOwe) * 100) / 100
            },
            data: splits
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/splits
 * @desc    Create a new split expense
 */
router.post("/", validate(createSplitSchema), async (req, res, next) => {
    try {
        const { title, totalAmount, paidBy, category, date, participants } = req.body;
        const formattedDate = date
            ? new Date(date).toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0];

        const split = new SplitExpense({
            user: req.user.id,
            title,
            totalAmount: Number(totalAmount),
            paidBy: paidBy || "me",
            category: (category || "other").toLowerCase(),
            date: formattedDate,
            participants: participants.map((p) => ({
                name: p.name.trim(),
                shareAmount: Number(p.shareAmount),
                settled: Boolean(p.settled)
            }))
        });

        await split.save();

        return res.status(201).json({
            success: true,
            message: "Split expense created successfully.",
            data: split
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   PATCH /api/splits/:id/settle
 * @desc    Toggle settled state for a participant (or settle all)
 */
router.patch("/:id/settle", async (req, res, next) => {
    try {
        const split = await SplitExpense.findOne({ _id: req.params.id, user: req.user.id });
        if (!split) {
            return res.status(404).json({
                success: false,
                error: "Split expense not found."
            });
        }

        const { participantId, settled } = req.body || {};
        if (participantId) {
            const p = split.participants.id(participantId);
            if (!p) {
                return res.status(404).json({
                    success: false,
                    error: "Participant not found in this split."
                });
            }
            p.settled = settled !== undefined ? Boolean(settled) : !p.settled;
        } else {
            const nextState = settled !== undefined ? Boolean(settled) : true;
            split.participants.forEach((p) => {
                p.settled = nextState;
            });
        }

        await split.save();

        return res.status(200).json({
            success: true,
            message: "Split settlement updated.",
            data: split
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   DELETE /api/splits/:id
 * @desc    Delete a split expense
 */
router.delete("/:id", async (req, res, next) => {
    try {
        const deleted = await SplitExpense.findOneAndDelete({ _id: req.params.id, user: req.user.id });
        if (!deleted) {
            return res.status(404).json({
                success: false,
                error: "Split expense not found."
            });
        }
        return res.status(200).json({
            success: true,
            message: "Split expense deleted.",
            deletedId: req.params.id
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

const express = require("express");
const SavingsGoal = require("../models/SavingsGoal");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// Apply JWT authentication middleware to all savings-goal routes
router.use(authMiddleware);

// Default goal template mirroring frontend default
const DEFAULT_GOAL = {
    title: "Emergency Fund",
    target: 100000,
    current: 72000
};

/**
 * @route   GET /api/savings-goal
 * @desc    Get the savings goal for the logged-in user
 * @access  Private
 */
router.get("/", async (req, res, next) => {
    try {
        let goal = await SavingsGoal.findOne({ user: req.user.id });

        // If no goal exists yet, initialize the default goal for the user
        if (!goal) {
            goal = new SavingsGoal({
                user: req.user.id,
                ...DEFAULT_GOAL
            });
            await goal.save();
        }

        return res.status(200).json({
            success: true,
            data: goal
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/savings-goal
 * @desc    Create a new savings goal for the logged-in user
 * @access  Private
 */
router.post("/", async (req, res, next) => {
    try {
        const { title, target, current } = req.body;

        if (!title || target === undefined || target === null) {
            return res.status(400).json({
                success: false,
                error: "Please provide both 'title' and 'target' amount."
            });
        }

        const numTarget = Number(target);
        if (isNaN(numTarget) || numTarget <= 0) {
            return res.status(400).json({
                success: false,
                error: "Target amount must be a positive number."
            });
        }

        const numCurrent = current !== undefined ? Number(current) : 0;
        if (isNaN(numCurrent) || numCurrent < 0) {
            return res.status(400).json({
                success: false,
                error: "Current amount cannot be negative."
            });
        }

        const goal = new SavingsGoal({
            user: req.user.id,
            title: title.trim(),
            target: numTarget,
            current: numCurrent
        });

        await goal.save();

        return res.status(201).json({
            success: true,
            message: "Savings goal created successfully.",
            data: goal
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   PUT /api/savings-goal
 * @route   PUT /api/savings-goal/:id
 * @desc    Update user's savings goal (title, target, current)
 * @access  Private
 */
const handleUpdate = async (req, res, next) => {
    try {
        const { title, target, current } = req.body;

        // Find existing goal (optionally match ID if supplied in route param)
        const query = { user: req.user.id };
        if (req.params.id) {
            query._id = req.params.id;
        }

        let goal = await SavingsGoal.findOne(query);

        if (!goal) {
            // If no goal was found, create one
            goal = new SavingsGoal({ user: req.user.id, ...DEFAULT_GOAL });
        }

        if (title !== undefined) {
            if (!title.trim()) {
                return res.status(400).json({ success: false, error: "Goal title cannot be empty." });
            }
            goal.title = title.trim();
        }

        if (target !== undefined) {
            const numTarget = Number(target);
            if (isNaN(numTarget) || numTarget <= 0) {
                return res.status(400).json({ success: false, error: "Target must be a positive number." });
            }
            goal.target = numTarget;
        }

        if (current !== undefined) {
            const numCurrent = Number(current);
            if (isNaN(numCurrent) || numCurrent < 0) {
                return res.status(400).json({ success: false, error: "Current amount cannot be negative." });
            }
            goal.current = numCurrent;
        }

        await goal.save();

        return res.status(200).json({
            success: true,
            message: "Savings goal updated successfully.",
            data: goal
        });
    } catch (err) {
        next(err);
    }
};

router.put("/", handleUpdate);
router.put("/:id", handleUpdate);

/**
 * @route   POST /api/savings-goal/contribute
 * @desc    Quick deposit contribution to user's active savings goal
 * @access  Private
 */
router.post("/contribute", async (req, res, next) => {
    try {
        const { amount } = req.body;
        const numAmount = Number(amount);

        if (isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({
                success: false,
                error: "Please provide a positive contribution amount."
            });
        }

        let goal = await SavingsGoal.findOne({ user: req.user.id });
        if (!goal) {
            goal = new SavingsGoal({ user: req.user.id, ...DEFAULT_GOAL });
        }

        goal.current = (goal.current || 0) + numAmount;
        await goal.save();

        return res.status(200).json({
            success: true,
            message: `Successfully contributed ${numAmount} to ${goal.title}.`,
            data: goal
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   DELETE /api/savings-goal/:id
 * @desc    Delete a specific savings goal by ID
 * @access  Private
 */
router.delete("/:id", async (req, res, next) => {
    try {
        const goal = await SavingsGoal.findOneAndDelete({
            _id: req.params.id,
            user: req.user.id
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                error: "Savings goal not found or permission denied."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Savings goal deleted successfully.",
            deletedId: req.params.id
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

const express = require("express");
const Budget = require("../models/Budget");
const authMiddleware = require("../middleware/auth");
const { validate, budgetPostSchema, budgetPutSchema } = require("../middleware/validate");

const router = express.Router();

// Apply JWT authentication middleware to all budget routes
router.use(authMiddleware);

// Standard default budget limits matching frontend initial state
const DEFAULT_LIMITS = {
    food: 15000,
    shopping: 10000,
    bills: 20000,
    investment: 25000,
    other: 8000
};

/**
 * @route   GET /api/budgets
 * @desc    Get all budget limits for the logged-in user (returns list and convenient limits map)
 * @access  Private
 */
router.get("/", async (req, res, next) => {
    try {
        let budgets = await Budget.find({ user: req.user.id });

        // If user has no custom limits saved yet, initialize default limits
        if (budgets.length === 0) {
            const seedEntries = Object.entries(DEFAULT_LIMITS).map(([category, limit]) => ({
                user: req.user.id,
                category,
                limit
            }));
            budgets = await Budget.insertMany(seedEntries);
        }

        // Build a dictionary map matching the frontend 'limits' structure
        const limitsMap = {};
        budgets.forEach(b => {
            limitsMap[b.category] = b.limit;
        });

        return res.status(200).json({
            success: true,
            count: budgets.length,
            limits: limitsMap,
            data: budgets
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/budgets/:id
 * @desc    Get a single budget record by ID
 * @access  Private
 */
router.get("/:id", async (req, res, next) => {
    try {
        const budget = await Budget.findOne({
            _id: req.params.id,
            user: req.user.id
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                error: "Budget record not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: budget
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/budgets
 * @desc    Create or upsert budget limit(s). Supports both single category {category, limit}
 *          and bulk map {limits: { food: 15000, ... }}
 * @access  Private
 */
router.post("/", validate(budgetPostSchema), async (req, res, next) => {
    try {
        // Bulk update mode (e.g. { limits: { food: 12000, shopping: 8000 } } or direct { food: 12000, ... })
        const limitsPayload = req.body.limits || req.body;
        const validCategories = ["food", "shopping", "bills", "investment", "other"];

        // If payload is an object with multiple category keys
        const providedKeys = Object.keys(limitsPayload).filter(k => validCategories.includes(k.toLowerCase()));

        if (providedKeys.length > 0 && !req.body.category) {
            const updatedBudgets = [];
            for (const key of providedKeys) {
                const limitValue = Number(limitsPayload[key]);
                if (!isNaN(limitValue) && limitValue >= 0) {
                    const updated = await Budget.findOneAndUpdate(
                        { user: req.user.id, category: key.toLowerCase() },
                        { limit: limitValue },
                        { new: true, upsert: true, runValidators: true }
                    );
                    updatedBudgets.push(updated);
                }
            }

            const limitsMap = {};
            updatedBudgets.forEach(b => { limitsMap[b.category] = b.limit; });

            return res.status(200).json({
                success: true,
                message: "Budget limits updated successfully.",
                limits: limitsMap,
                data: updatedBudgets
            });
        }

        // Single category creation/upsert mode
        const { category, limit } = req.body;
        if (!category || limit === undefined || limit === null) {
            return res.status(400).json({
                success: false,
                error: "Please provide both 'category' and 'limit' amount."
            });
        }

        const numLimit = Number(limit);
        if (isNaN(numLimit) || numLimit < 0) {
            return res.status(400).json({
                success: false,
                error: "Limit must be a non-negative number."
            });
        }

        const updated = await Budget.findOneAndUpdate(
            { user: req.user.id, category: category.toLowerCase().trim() },
            { limit: numLimit },
            { new: true, upsert: true, runValidators: true }
        );

        return res.status(201).json({
            success: true,
            message: `Budget limit for '${category}' updated.`,
            data: updated
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   PUT /api/budgets/:id
 * @desc    Update a specific budget limit by record ID
 * @access  Private
 */
router.put("/:id", validate(budgetPutSchema), async (req, res, next) => {
    try {
        const { limit, category } = req.body;

        const budget = await Budget.findOne({
            _id: req.params.id,
            user: req.user.id
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                error: "Budget record not found."
            });
        }

        if (limit !== undefined) {
            const numLimit = Number(limit);
            if (isNaN(numLimit) || numLimit < 0) {
                return res.status(400).json({
                    success: false,
                    error: "Limit must be a non-negative number."
                });
            }
            budget.limit = numLimit;
        }

        if (category !== undefined) {
            budget.category = category.toLowerCase().trim();
        }

        await budget.save();

        return res.status(200).json({
            success: true,
            message: "Budget updated successfully.",
            data: budget
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   DELETE /api/budgets/:id
 * @desc    Delete a budget record by ID
 * @access  Private
 */
router.delete("/:id", async (req, res, next) => {
    try {
        const budget = await Budget.findOneAndDelete({
            _id: req.params.id,
            user: req.user.id
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                error: "Budget record not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Budget limit record deleted successfully.",
            deletedId: req.params.id
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

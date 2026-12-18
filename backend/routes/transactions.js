const express = require("express");
const Transaction = require("../models/Transaction");
const authMiddleware = require("../middleware/auth");
const {
    validate,
    createTransactionSchema,
    updateTransactionSchema,
    parseSmsSchema,
    importCsvSchema
} = require("../middleware/validate");
const { parseSmsOrUpiText, parseBankCsv } = require("../utils/transactionParser");

const router = express.Router();

// Apply JWT authentication middleware to all transaction routes
router.use(authMiddleware);

/**
 * @route   GET /api/transactions
 * @desc    Get all transactions for the logged-in user (supports search, type & category filters, sorting)
 * @access  Private
 */
router.get("/", async (req, res, next) => {
    try {
        const { type, category, search, sort } = req.query;

        // Base query: Strictly scoped to the logged-in user
        const query = { user: req.user.id };

        // Filter by type ('income' or 'expense')
        if (type && type !== "all") {
            query.type = type.toLowerCase();
        }

        // Filter by category
        if (category && category !== "all") {
            query.category = category.toLowerCase();
        }

        // Search in title (sanitized against regex injection and capped at 50 characters)
        if (search) {
            const sanitizedSearch = String(search).slice(0, 50).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            query.title = { $regex: sanitizedSearch, $options: "i" };
        }

        // Sorting options
        let sortOption = { date: -1, createdAt: -1 }; // default: newest first
        if (sort === "date-asc") sortOption = { date: 1, createdAt: 1 };
        if (sort === "amount-desc") sortOption = { amount: -1 };
        if (sort === "amount-asc") sortOption = { amount: 1 };

        const transactions = await Transaction.find(query).sort(sortOption);

        // Calculate summary metrics for the fetched list
        let totalIncome = 0;
        let totalExpense = 0;
        transactions.forEach(t => {
            if (t.type === "income") totalIncome += t.amount;
            else totalExpense += t.amount;
        });

        return res.status(200).json({
            success: true,
            count: transactions.length,
            summary: {
                totalIncome,
                totalExpense,
                balance: totalIncome - totalExpense
            },
            data: transactions
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/transactions/:id
 * @desc    Get a single transaction by ID (must belong to logged-in user)
 * @access  Private
 */
router.get("/:id", async (req, res, next) => {
    try {
        const transaction = await Transaction.findOne({
            _id: req.params.id,
            user: req.user.id
        });

        if (!transaction) {
            return res.status(404).json({
                success: false,
                error: "Transaction not found or you do not have permission to view it."
            });
        }

        return res.status(200).json({
            success: true,
            data: transaction
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/transactions
 * @desc    Create a new transaction for the logged-in user
 * @access  Private
 */
router.post("/", validate(createTransactionSchema), async (req, res, next) => {
    try {
        const { title, category, type, amount, date, isRecurring, recurringInterval } = req.body;

        // Format date string (YYYY-MM-DD) or default to today
        const formattedDate = date
            ? new Date(date).toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0];

        const transaction = new Transaction({
            user: req.user.id,
            title: title.trim(),
            category: category.toLowerCase().trim(),
            type: type.toLowerCase(),
            amount: Number(amount),
            date: formattedDate,
            isRecurring: Boolean(isRecurring),
            recurringInterval: ["weekly", "monthly", "yearly"].includes(recurringInterval) ? recurringInterval : "none"
        });

        await transaction.save();

        return res.status(201).json({
            success: true,
            message: "Transaction logged successfully.",
            data: transaction
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/transactions/parse-sms
 * @desc    Parse a pasted UPI / Bank SMS alert (optionally saving immediately)
 * @access  Private
 */
router.post("/parse-sms", validate(parseSmsSchema), async (req, res, next) => {
    try {
        const { text, autoSave } = req.body;
        const parsed = parseSmsOrUpiText(text);

        if (autoSave) {
            const transaction = new Transaction({
                user: req.user.id,
                ...parsed,
                isRecurring: false,
                recurringInterval: "none"
            });
            await transaction.save();
            return res.status(201).json({
                success: true,
                message: "SMS parsed and transaction logged successfully.",
                parsed,
                data: transaction
            });
        }

        return res.status(200).json({
            success: true,
            parsed
        });
    } catch (err) {
        return res.status(400).json({
            success: false,
            error: err.message || "Could not parse SMS text."
        });
    }
});

/**
 * @route   POST /api/transactions/import-csv
 * @desc    Bulk import transactions from a bank/FinNest CSV statement
 * @access  Private
 */
router.post("/import-csv", validate(importCsvSchema), async (req, res, next) => {
    try {
        const { csvText } = req.body;
        const rows = parseBankCsv(csvText, 100);

        const docs = rows.map((row) => ({
            user: req.user.id,
            title: row.title,
            category: row.category,
            type: row.type,
            amount: row.amount,
            date: row.date,
            isRecurring: false,
            recurringInterval: "none"
        }));

        const inserted = await Transaction.insertMany(docs);

        return res.status(201).json({
            success: true,
            message: `Imported ${inserted.length} transaction${inserted.length === 1 ? "" : "s"} successfully.`,
            count: inserted.length,
            data: inserted
        });
    } catch (err) {
        return res.status(400).json({
            success: false,
            error: err.message || "Failed to import CSV statement."
        });
    }
});

/**
 * @route   PUT /api/transactions/:id
 * @desc    Update an existing transaction belonging to the logged-in user
 * @access  Private
 */
router.put("/:id", validate(updateTransactionSchema), async (req, res, next) => {
    try {
        const { title, category, type, amount, date, isRecurring, recurringInterval } = req.body;

        const transaction = await Transaction.findOne({
            _id: req.params.id,
            user: req.user.id
        });

        if (!transaction) {
            return res.status(404).json({
                success: false,
                error: "Transaction not found or you do not have permission to modify it."
            });
        }

        // Apply updates if provided
        if (title !== undefined) transaction.title = title.trim();
        if (category !== undefined) transaction.category = category.toLowerCase().trim();
        if (type !== undefined) transaction.type = type.toLowerCase();
        if (amount !== undefined) transaction.amount = Number(amount);
        if (date !== undefined) {
            transaction.date = new Date(date).toISOString().split("T")[0];
        }
        if (isRecurring !== undefined) {
            transaction.isRecurring = Boolean(isRecurring);
        }
        if (recurringInterval !== undefined) {
            transaction.recurringInterval = ["none", "weekly", "monthly", "yearly"].includes(recurringInterval) ? recurringInterval : "none";
        }

        await transaction.save();

        return res.status(200).json({
            success: true,
            message: "Transaction updated successfully.",
            data: transaction
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   DELETE /api/transactions/:id
 * @desc    Delete a transaction belonging to the logged-in user
 * @access  Private
 */
router.delete("/:id", async (req, res, next) => {
    try {
        const transaction = await Transaction.findOneAndDelete({
            _id: req.params.id,
            user: req.user.id
        });

        if (!transaction) {
            return res.status(404).json({
                success: false,
                error: "Transaction not found or you do not have permission to delete it."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Transaction deleted successfully.",
            deletedId: req.params.id
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

const { z } = require("zod");

/**
 * Helper to validate positive amount with at most 2 decimal places
 */
const amountSchema = z.preprocess(
    (val) => {
        if (typeof val === "string" && val.trim() !== "") {
            const num = Number(val);
            return isNaN(num) ? val : num;
        }
        return val;
    },
    z.number({ error: "Please provide all required fields: title, category, type, and amount." })
    .positive({ error: "Amount must be a positive number greater than 0." })
    .refine((val) => Number(val.toFixed(2)) === val, { error: "Amount can have at most 2 decimal places" })
);

/**
 * Helper for real calendar date verification
 * Rejects invalid dates such as "2026-02-31" or invalid date strings
 */
const realDateSchema = z.string({ error: "Date must be a valid date string" }).refine((val) => {
    if (!val) return true;
    const d = new Date(val);
    if (isNaN(d.getTime())) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        const [year, month, day] = val.split("-").map(Number);
        const utc = new Date(Date.UTC(year, month - 1, day));
        return (
            utc.getUTCFullYear() === year &&
            utc.getUTCMonth() === month - 1 &&
            utc.getUTCDate() === day
        );
    }
    return true;
}, { error: "Date must be a real calendar date" });

/**
 * Helper for trimmed title strings
 */
const trimmedTitleSchema = z.string({ error: "Please provide all required fields: title, category, type, and amount." })
    .transform((val) => val.trim())
    .refine((val) => val.length > 0, { error: "Title cannot be empty" })
    .refine((val) => val.length <= 100, { error: "Title cannot exceed 100 characters" });

/**
 * Password policy schema: min 8 characters, at least one letter, at least one number
 */
const passwordPolicySchema = z.string({ error: "Password is required" })
    .min(1, { error: "Password is required" })
    .min(8, { error: "Password must be at least 8 characters long" })
    .refine((val) => /[A-Za-z]/.test(val), { error: "Password must contain at least one letter" })
    .refine((val) => /\d/.test(val), { error: "Password must contain at least one number" });

/**
 * Registration schema
 */
const registerSchema = z.object({
    name: z.string({ error: "Please provide all required fields: name, email, and password." })
        .trim()
        .min(1, { error: "Please provide all required fields: name, email, and password." })
        .min(2, { error: "Name must be at least 2 characters long" }),
    email: z.string({ error: "Please provide all required fields: name, email, and password." })
        .trim()
        .min(1, { error: "Please provide all required fields: name, email, and password." })
        .toLowerCase()
        .email({ error: "Please provide a valid email address." }),
    password: z.string({ error: "Please provide all required fields: name, email, and password." })
        .min(1, { error: "Please provide all required fields: name, email, and password." })
        .min(8, { error: "Password must be at least 8 characters long" })
        .refine((val) => /[A-Za-z]/.test(val), { error: "Password must contain at least one letter" })
        .refine((val) => /\d/.test(val), { error: "Password must contain at least one number" })
});

/**
 * Login schema: accepts identifier (email or phone) or email plus password
 */
const loginSchema = z.object({
    identifier: z.string().trim().min(1).optional(),
    email: z.string().trim().min(1).optional(),
    password: z.string({ error: "Please provide both email and password." })
        .min(1, { error: "Please provide both email and password." })
}).refine(
    (data) => Boolean((data.identifier && data.identifier.length > 0) || (data.email && data.email.length > 0)),
    { message: "Please provide both email and password." }
);

/**
 * Profile update schema
 */
const profileUpdateSchema = z.object({
    name: z.string().trim().min(2, { error: "Name must be at least 2 characters long" }).optional(),
    email: z.string().trim().toLowerCase().email({ error: "Please provide a valid email address." }).optional(),
    password: passwordPolicySchema.optional(),
    currentPassword: z.string().optional()
});

/**
 * Transaction schemas (create & update)
 */
const createTransactionSchema = z.object({
    title: trimmedTitleSchema,
    category: z.string({ error: "Please provide all required fields: title, category, type, and amount." })
        .trim()
        .min(1, { error: "Category cannot be empty" }),
    type: z.enum(["income", "expense"], { error: "Transaction type must be either 'income' or 'expense'." }),
    amount: amountSchema,
    date: realDateSchema.optional(),
    isRecurring: z.boolean().optional(),
    recurringInterval: z.enum(["none", "weekly", "monthly", "yearly"]).optional()
});

const updateTransactionSchema = z.object({
    title: z.string()
        .transform((val) => val.trim())
        .refine((val) => val.length > 0, { error: "Title cannot be empty" })
        .refine((val) => val.length <= 100, { error: "Title cannot exceed 100 characters" })
        .optional(),
    category: z.string().trim().min(1, { error: "Category cannot be empty" }).optional(),
    type: z.enum(["income", "expense"], { error: "Type must be either 'income' or 'expense'." }).optional(),
    amount: z.preprocess(
        (val) => {
            if (typeof val === "string" && val.trim() !== "") {
                const num = Number(val);
                return isNaN(num) ? val : num;
            }
            return val;
        },
        z.number({ error: "Amount must be a positive number greater than 0." })
        .positive({ error: "Amount must be a positive number greater than 0." })
        .refine((val) => Number(val.toFixed(2)) === val, { error: "Amount can have at most 2 decimal places" })
    ).optional(),
    date: realDateSchema.optional(),
    isRecurring: z.boolean().optional(),
    recurringInterval: z.enum(["none", "weekly", "monthly", "yearly"]).optional()
});

/**
 * Budget schemas (create/upsert & update)
 */
const budgetLimitSchema = z.preprocess(
    (val) => {
        if (typeof val === "string" && val.trim() !== "") {
            const num = Number(val);
            return isNaN(num) ? val : num;
        }
        return val;
    },
    z.number({ error: "Limit must be a non-negative number." })
    .positive({ error: "Limit must be a positive number greater than 0." })
    .refine((val) => Number(val.toFixed(2)) === val, { error: "Limit can have at most 2 decimal places" })
);

const singleBudgetSchema = z.object({
    category: z.string({ error: "Please provide both 'category' and 'limit' amount." })
        .trim()
        .min(1, { error: "Category cannot be empty" }),
    limit: budgetLimitSchema
});

const bulkBudgetSchema = z.record(z.string(), z.any()).refine(
    (obj) => {
        const targetObj = obj.limits || obj;
        const validCats = ["food", "shopping", "bills", "investment", "other"];
        const keys = Object.keys(targetObj).filter((k) => validCats.includes(k.toLowerCase()));
        if (keys.length === 0) return false;
        return keys.every((k) => {
            const val = Number(targetObj[k]);
            return !isNaN(val) && val > 0 && Number(val.toFixed(2)) === val;
        });
    },
    { error: "Limit must be a positive number with at most 2 decimal places." }
);

const budgetPostSchema = z.any().superRefine((val, ctx) => {
    if (!val || typeof val !== "object") {
        ctx.addIssue({ code: "custom", message: "Please provide both 'category' and 'limit' amount." });
        return;
    }
    if ("category" in val || ("limit" in val && !("limits" in val))) {
        const r = singleBudgetSchema.safeParse(val);
        if (!r.success) {
            r.error.issues.forEach((i) => ctx.addIssue(i));
        }
    } else {
        const r = bulkBudgetSchema.safeParse(val);
        if (!r.success) {
            r.error.issues.forEach((i) => ctx.addIssue(i));
        }
    }
});

const budgetPutSchema = z.object({
    category: z.string().trim().min(1, { error: "Category cannot be empty" }).optional(),
    limit: budgetLimitSchema.optional()
});

/**
 * Savings goal schemas
 */
const savingsTargetSchema = z.preprocess(
    (val) => {
        if (typeof val === "string" && val.trim() !== "") {
            const num = Number(val);
            return isNaN(num) ? val : num;
        }
        return val;
    },
    z.number({ error: "Target amount must be a positive number." })
    .positive({ error: "Target amount must be a positive number." })
    .refine((val) => Number(val.toFixed(2)) === val, { error: "Target amount can have at most 2 decimal places" })
);

const savingsCurrentSchema = z.preprocess(
    (val) => {
        if (typeof val === "string" && val.trim() !== "") {
            const num = Number(val);
            return isNaN(num) ? val : num;
        }
        return val;
    },
    z.number({ error: "Current amount cannot be negative." })
    .nonnegative({ error: "Current amount cannot be negative." })
    .refine((val) => Number(val.toFixed(2)) === val, { error: "Current amount can have at most 2 decimal places" })
);

const savingsGoalCreateSchema = z.object({
    title: z.string({ error: "Please provide both 'title' and 'target' amount." })
        .transform((val) => val.trim())
        .refine((val) => val.length > 0, { error: "Title cannot be empty" })
        .refine((val) => val.length <= 100, { error: "Title cannot exceed 100 characters" }),
    target: savingsTargetSchema,
    current: savingsCurrentSchema.optional()
});

const savingsGoalUpdateSchema = z.object({
    title: z.string()
        .transform((val) => val.trim())
        .refine((val) => val.length > 0, { error: "Goal title cannot be empty." })
        .refine((val) => val.length <= 100, { error: "Title cannot exceed 100 characters" })
        .optional(),
    target: savingsTargetSchema.optional(),
    current: savingsCurrentSchema.optional()
});

const savingsGoalContributeSchema = z.object({
    amount: z.preprocess(
        (val) => {
            if (typeof val === "string" && val.trim() !== "") {
                const num = Number(val);
                return isNaN(num) ? val : num;
            }
            return val;
        },
        z.number({ error: "Please provide a positive contribution amount." })
        .positive({ error: "Please provide a positive contribution amount." })
        .refine((val) => Number(val.toFixed(2)) === val, { error: "Contribution amount can have at most 2 decimal places" })
    )
});

/**
 * SMS / UPI Parser & CSV Import schemas
 */
const parseSmsSchema = z.object({
    text: z.string({ error: "Please paste an SMS or UPI message." })
        .trim()
        .min(3, { error: "Message is too short to parse." })
        .max(600, { error: "Message cannot exceed 600 characters." }),
    autoSave: z.boolean().optional()
});

const importCsvSchema = z.object({
    csvText: z.string({ error: "CSV content is required." })
        .min(5, { error: "CSV content is too short." })
        .max(150000, { error: "CSV file is too large (max 150KB)." })
});

/**
 * Split Expense schemas
 */
const splitParticipantInputSchema = z.object({
    name: z.string().trim().min(1, { error: "Participant name is required." }).max(60),
    shareAmount: amountSchema,
    settled: z.boolean().optional()
});

const createSplitSchema = z.object({
    title: trimmedTitleSchema,
    totalAmount: amountSchema,
    paidBy: z.enum(["me", "other"]).optional(),
    category: z.string().trim().min(1).optional(),
    date: realDateSchema.optional(),
    participants: z.array(splitParticipantInputSchema).min(1, { error: "Add at least one participant to split with." })
});

/**
 * Debt & EMI schemas
 */
const nonNegNumberSchema = (msg) => z.preprocess(
    (val) => (typeof val === "string" && val.trim() !== "" ? Number(val) : val),
    z.number({ error: msg }).nonnegative({ error: msg })
);

const createDebtSchema = z.object({
    name: trimmedTitleSchema,
    type: z.enum(["loan", "credit_card", "emi"]).optional(),
    principal: amountSchema,
    remainingBalance: nonNegNumberSchema("Remaining balance must be 0 or greater.").optional(),
    interestRate: z.preprocess(
        (val) => (typeof val === "string" && val.trim() !== "" ? Number(val) : val),
        z.number({ error: "Interest rate must be between 0 and 100." }).min(0).max(100)
    ).optional(),
    emiAmount: amountSchema,
    dueDay: z.preprocess(
        (val) => (typeof val === "string" && val.trim() !== "" ? Number(val) : val),
        z.number().int().min(1).max(31)
    ).optional()
});

const debtPaymentSchema = z.object({
    amount: amountSchema,
    logTransaction: z.boolean().optional()
});

/**
 * AI Chat & Alert Preferences schemas
 */
const aiChatSchema = z.object({
    message: z.string({ error: "Please enter a question for the AI Advisor." })
        .trim()
        .min(1, { error: "Message cannot be empty." })
        .max(1000, { error: "Message cannot exceed 1000 characters." }),
    currency: z.enum(["INR", "USD", "EUR", "GBP"]).optional()
});

const alertPreferencesSchema = z.object({
    emailBudgetAlerts: z.boolean().optional(),
    smsBillReminders: z.boolean().optional()
});

/**
 * Validation Middleware Generator
 * Validates req.body against provided Zod schema.
 * Returns 400 with a clear error message on validation failure.
 */
const validate = (schema) => (req, res, next) => {
    try {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            const issues = result.error.issues || result.error.errors || [];
            const firstError = issues[0];
            const message = firstError ? firstError.message : "Invalid input data.";
            return res.status(400).json({
                success: false,
                error: message,
                details: issues.map((e) => ({
                    field: (e.path || []).join("."),
                    message: e.message
                }))
            });
        }
        req.body = result.data;
        next();
    } catch (err) {
        return res.status(400).json({
            success: false,
            error: "Validation failed: " + err.message
        });
    }
};

module.exports = {
    validate,
    passwordPolicySchema,
    registerSchema,
    loginSchema,
    profileUpdateSchema,
    createTransactionSchema,
    updateTransactionSchema,
    budgetPostSchema,
    budgetPutSchema,
    savingsGoalCreateSchema,
    savingsGoalUpdateSchema,
    savingsGoalContributeSchema,
    parseSmsSchema,
    importCsvSchema,
    createSplitSchema,
    createDebtSchema,
    debtPaymentSchema,
    aiChatSchema,
    alertPreferencesSchema
};

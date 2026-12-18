const crypto = require("crypto");
const User = require("./models/User");
const Transaction = require("./models/Transaction");
const Budget = require("./models/Budget");
const SavingsGoal = require("./models/SavingsGoal");

const DEMO_USER = {
    name: "Demo User",
    email: "demo@finnest.app"
};

const DEFAULT_TRANSACTIONS = [
    { title: "Salary Credit", category: "salary", type: "income", amount: 80000, date: "2026-07-01" },
    { title: "Office Bonus", category: "salary", type: "income", amount: 2500, date: "2026-07-10" },
    { title: "Amazon Shopping", category: "shopping", type: "expense", amount: 3450, date: "2026-07-03" },
    { title: "Netflix Premium", category: "bills", type: "expense", amount: 649, date: "2026-07-05" },
    { title: "Monthly Rent", category: "bills", type: "expense", amount: 15000, date: "2026-07-01" },
    { title: "McDonalds Dinner", category: "food", type: "expense", amount: 1850, date: "2026-07-11" },
    { title: "Stock Dividend", category: "investment", type: "income", amount: 3200, date: "2026-07-08" },
    { title: "Electricity & WiFi", category: "bills", type: "expense", amount: 2800, date: "2026-07-09" }
];

const DEFAULT_LIMITS = [
    { category: "food", limit: 15000 },
    { category: "shopping", limit: 10000 },
    { category: "bills", limit: 20000 },
    { category: "investment", limit: 25000 },
    { category: "other", limit: 8000 }
];

/**
 * Seed initial demo account and sample financial data into MongoDB.
 * Ensures that clicking 'Instant Demo Login' on the frontend immediately displays
 * a fully populated dashboard without requiring manual data entry.
 */
async function seedDemoData() {
    try {
        let user = await User.findOne({ email: DEMO_USER.email });
        if (!user) {
            console.log("🌱 [Seed] Creating default demo user account...");
            user = new User({
                ...DEMO_USER,
                password: crypto.randomBytes(32).toString("hex"),
                emailVerified: true,
                phoneVerified: false
            });
            await user.save();
        }

        // Seed demo transactions if none exist for this user
        const txnCount = await Transaction.countDocuments({ user: user._id });
        if (txnCount === 0) {
            console.log("🌱 [Seed] Seeding sample transactions...");
            const txns = DEFAULT_TRANSACTIONS.map(t => ({ ...t, user: user._id }));
            await Transaction.insertMany(txns);
        }

        // Seed demo budget limits if none exist
        const budgetCount = await Budget.countDocuments({ user: user._id });
        if (budgetCount === 0) {
            console.log("🌱 [Seed] Seeding sample budget limits...");
            const budgets = DEFAULT_LIMITS.map(b => ({ ...b, user: user._id }));
            await Budget.insertMany(budgets);
        }

        // Seed demo savings goal if none exists
        const goalCount = await SavingsGoal.countDocuments({ user: user._id });
        if (goalCount === 0) {
            console.log("🌱 [Seed] Seeding sample savings goal...");
            await SavingsGoal.create({
                user: user._id,
                title: "Emergency Fund",
                target: 100000,
                current: 72000
            });
        }

        return user;
    } catch (err) {
        console.error("⚠️ [Seed] Error seeding demo data:", err.message);
        throw err;
    }
}

module.exports = { seedDemoData, DEMO_USER };

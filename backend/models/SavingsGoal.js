const mongoose = require("mongoose");

/**
 * SavingsGoal Schema
 * Represents a user's target savings fund (title, target, current).
 * Mirrors the exact shape of 'finNestSavingsGoal' from the frontend.
 */
const savingsGoalSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Savings goal must belong to a user"],
            index: true
        },
        title: {
            type: String,
            required: [true, "Goal title is required"],
            trim: true,
            default: "Emergency Fund",
            maxlength: [80, "Title cannot exceed 80 characters"]
        },
        target: {
            type: Number,
            required: [true, "Target amount is required"],
            min: [1, "Target amount must be at least 1"]
        },
        current: {
            type: Number,
            default: 0,
            min: [0, "Current saved amount cannot be negative"]
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

// Virtual percentage calculation
savingsGoalSchema.virtual("percentage").get(function () {
    if (!this.target || this.target <= 0) return 0;
    return Math.min(Math.round((this.current / this.target) * 100), 100);
});

savingsGoalSchema.virtual("id").get(function () {
    return this._id.toHexString();
});

module.exports = mongoose.model("SavingsGoal", savingsGoalSchema);

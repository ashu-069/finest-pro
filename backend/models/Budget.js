const mongoose = require("mongoose");

/**
 * Budget Schema
 * Represents a monthly spending limit for a specific category.
 * Matches categories used in the FinNest dashboard budget progress bars.
 */
const budgetSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Budget limit must belong to a user"],
            index: true
        },
        category: {
            type: String,
            required: [true, "Budget category is required"],
            trim: true,
            lowercase: true,
            enum: {
                values: ["food", "shopping", "bills", "investment", "other"],
                message: "{VALUE} is not a valid budget category"
            }
        },
        limit: {
            type: Number,
            required: [true, "Budget limit amount is required"],
            min: [0, "Limit cannot be negative"]
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

// Compound index: A user can only have one budget document per category
budgetSchema.index({ user: 1, category: 1 }, { unique: true });

budgetSchema.virtual("id").get(function () {
    return this._id.toHexString();
});

module.exports = mongoose.model("Budget", budgetSchema);

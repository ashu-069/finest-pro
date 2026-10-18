const mongoose = require("mongoose");

/**
 * Transaction Schema
 * Represents an individual income or expense entry.
 * Mirrors the exact data shape used by the FinNest frontend.
 */
const transactionSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Transaction must belong to a user"],
            index: true
        },
        title: {
            type: String,
            required: [true, "Transaction title is required"],
            trim: true,
            maxlength: [100, "Title cannot exceed 100 characters"]
        },
        category: {
            type: String,
            required: [true, "Category is required"],
            trim: true,
            lowercase: true,
            enum: {
                values: [
                    "salary",
                    "investment",
                    "food",
                    "shopping",
                    "bills",
                    "transport",
                    "entertainment",
                    "other"
                ],
                message: "{VALUE} is not a supported transaction category"
            }
        },
        type: {
            type: String,
            required: [true, "Transaction type is required"],
            enum: {
                values: ["income", "expense"],
                message: "Type must be either 'income' or 'expense'"
            }
        },
        amount: {
            type: Number,
            required: [true, "Amount is required"],
            min: [0.01, "Amount must be greater than zero"]
        },
        date: {
            type: String,
            default: () => new Date().toISOString().split("T")[0],
            match: [/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format"]
        },
        isRecurring: {
            type: Boolean,
            default: false
        },
        recurringInterval: {
            type: String,
            enum: ["none", "weekly", "monthly", "yearly"],
            default: "none"
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

// Virtual 'id' mapping to '_id' so the frontend can access either 'id' or '_id'
transactionSchema.virtual("id").get(function () {
    return this._id.toHexString();
});

module.exports = mongoose.model("Transaction", transactionSchema);

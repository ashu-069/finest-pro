const mongoose = require("mongoose");

const participantSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Participant name is required"],
            trim: true,
            maxlength: [60, "Participant name cannot exceed 60 characters"]
        },
        shareAmount: {
            type: Number,
            required: [true, "Share amount is required"],
            min: [0.01, "Share amount must be greater than zero"]
        },
        settled: {
            type: Boolean,
            default: false
        }
    },
    { _id: true }
);

/**
 * SplitExpense Schema
 * Tracks shared bills and IOUs with friends/roommates.
 */
const splitExpenseSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        title: {
            type: String,
            required: [true, "Split expense title is required"],
            trim: true,
            maxlength: [100, "Title cannot exceed 100 characters"]
        },
        totalAmount: {
            type: Number,
            required: [true, "Total amount is required"],
            min: [0.01, "Total amount must be greater than zero"]
        },
        paidBy: {
            type: String,
            enum: ["me", "other"],
            default: "me"
        },
        category: {
            type: String,
            trim: true,
            lowercase: true,
            default: "other"
        },
        date: {
            type: String,
            default: () => new Date().toISOString().split("T")[0],
            match: [/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format"]
        },
        participants: {
            type: [participantSchema],
            validate: {
                validator: (arr) => Array.isArray(arr) && arr.length > 0,
                message: "At least one participant is required"
            }
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

splitExpenseSchema.virtual("id").get(function () {
    return this._id.toHexString();
});

module.exports = mongoose.model("SplitExpense", splitExpenseSchema);

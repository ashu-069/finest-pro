const mongoose = require("mongoose");

/**
 * Debt & EMI Schema
 * Tracks loans, credit card balances, and recurring EMIs for payoff planning.
 */
const debtSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        name: {
            type: String,
            required: [true, "Debt name is required"],
            trim: true,
            maxlength: [100, "Debt name cannot exceed 100 characters"]
        },
        type: {
            type: String,
            enum: ["loan", "credit_card", "emi"],
            default: "loan"
        },
        principal: {
            type: Number,
            required: [true, "Principal amount is required"],
            min: [1, "Principal must be at least 1"]
        },
        remainingBalance: {
            type: Number,
            required: [true, "Remaining balance is required"],
            min: [0, "Remaining balance cannot be negative"]
        },
        interestRate: {
            type: Number,
            default: 0,
            min: [0, "Interest rate cannot be negative"],
            max: [100, "Interest rate cannot exceed 100%"]
        },
        emiAmount: {
            type: Number,
            required: [true, "Monthly EMI or payment is required"],
            min: [1, "Monthly payment must be at least 1"]
        },
        dueDay: {
            type: Number,
            default: 5,
            min: [1, "Due day must be between 1 and 31"],
            max: [31, "Due day must be between 1 and 31"]
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

debtSchema.virtual("id").get(function () {
    return this._id.toHexString();
});

module.exports = mongoose.model("Debt", debtSchema);

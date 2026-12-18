const mongoose = require("mongoose");

/**
 * PendingPhoneVerification Schema
 * Manages phone number verification for authenticated users in Settings.
 * Auto-purged 30 minutes after creation via MongoDB TTL index.
 */
const pendingPhoneVerificationSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User reference is required"],
            index: true
        },
        phone: {
            type: String,
            required: [true, "Phone number is required"],
            trim: true
        },
        otpHash: {
            type: String,
            required: [true, "OTP hash is required"]
        },
        expiresAt: {
            type: Date,
            required: [true, "Expiration date is required"]
        },
        attempts: {
            type: Number,
            default: 0
        },
        lastSentAt: {
            type: Date,
            default: Date.now
        },
        createdAt: {
            type: Date,
            default: Date.now,
            // 30-minute TTL index
            expires: 1800
        }
    },
    {
        timestamps: false
    }
);

module.exports = mongoose.model("PendingPhoneVerification", pendingPhoneVerificationSchema);

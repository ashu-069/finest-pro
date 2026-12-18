const mongoose = require("mongoose");

/**
 * PendingPhoneLogin Schema
 * Manages temporary phone login OTP verification codes.
 * Auto-purged 30 minutes after creation via MongoDB TTL index.
 */
const pendingPhoneLoginSchema = new mongoose.Schema(
    {
        phone: {
            type: String,
            required: [true, "Phone number is required"],
            trim: true,
            index: true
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

module.exports = mongoose.model("PendingPhoneLogin", pendingPhoneLoginSchema);

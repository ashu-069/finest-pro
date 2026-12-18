const mongoose = require("mongoose");

/**
 * PendingSignup Schema
 * Holds unverified registration data during the two-step (email + phone) verification flow.
 * Passwords are pre-hashed before insertion.
 * Records automatically expire and are purged by MongoDB 30 minutes after creation.
 */
const pendingSignupSchema = new mongoose.Schema(
    {
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true
        },
        phone: {
            type: String,
            required: [true, "Phone number is required"],
            trim: true
        },
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true
        },
        passwordHash: {
            type: String,
            required: [true, "Password hash is required"]
        },
        emailOtpHash: {
            type: String
        },
        emailOtpExpiresAt: {
            type: Date
        },
        emailAttempts: {
            type: Number,
            default: 0
        },
        emailVerified: {
            type: Boolean,
            default: false
        },
        phoneOtpHash: {
            type: String
        },
        phoneOtpExpiresAt: {
            type: Date
        },
        phoneAttempts: {
            type: Number,
            default: 0
        },
        phoneVerified: {
            type: Boolean,
            default: false
        },
        emailLastSentAt: {
            type: Date
        },
        phoneLastSentAt: {
            type: Date
        },
        smsSendCount: {
            type: Number,
            default: 0
        },
        createdAt: {
            type: Date,
            default: Date.now,
            // 30-minute TTL index (1800 seconds)
            expires: 1800
        }
    },
    {
        timestamps: false
    }
);

module.exports = mongoose.model("PendingSignup", pendingSignupSchema);

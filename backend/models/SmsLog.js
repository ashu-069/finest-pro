const mongoose = require("mongoose");

/**
 * SmsLog Schema
 * Tracks SMS dispatches for abuse mitigation.
 * Auto-expires 1 hour (3600 seconds) after creation via MongoDB TTL index.
 */
const smsLogSchema = new mongoose.Schema(
    {
        phone: {
            type: String,
            required: true,
            index: true
        },
        ip: {
            type: String,
            required: true,
            index: true
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            index: true
        },
        createdAt: {
            type: Date,
            default: Date.now,
            // 24-hour TTL index for daily user abuse mitigation
            expires: 86400
        }
    },
    {
        timestamps: false
    }
);

module.exports = mongoose.model("SmsLog", smsLogSchema);

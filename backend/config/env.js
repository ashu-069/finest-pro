const path = require("path");
require("dotenv").config();
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

/**
 * Validates and returns environment configuration.
 * Throws an error at startup if JWT_SECRET is missing or shorter than 32 characters
 * (except when NODE_ENV === "test", where test suites can provide their own).
 */
function validateEnv() {
    const nodeEnv = process.env.NODE_ENV || "development";
    const secret = process.env.JWT_SECRET;

    if (nodeEnv !== "test") {
        if (!secret) {
            throw new Error("Fatal: JWT_SECRET environment variable is missing. It must be at least 32 characters long.");
        }
        if (secret.length < 32) {
            throw new Error(`Fatal: JWT_SECRET must be at least 32 characters long. Current secret length is ${secret.length}.`);
        }
    }

    const parseOrigins = (str) => {
        if (!str) return [];
        return str.split(",").map((s) => s.trim()).filter(Boolean);
    };

    const allowedProductionOrigins = [
        ...parseOrigins(process.env.FRONTEND_URL),
        ...parseOrigins(process.env.CORS_ORIGIN)
    ];

    return {
        NODE_ENV: nodeEnv,
        PORT: process.env.PORT || 5000,
        MONGO_URI: process.env.MONGO_URI || "mongodb://localhost:27017/finnest",
        JWT_SECRET: secret || (nodeEnv === "test" ? "finnest_test_super_secret_jwt_key_2026" : ""),
        JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
        FRONTEND_URL: process.env.FRONTEND_URL,
        CORS_ORIGIN: process.env.CORS_ORIGIN,
        ALLOWED_PRODUCTION_ORIGINS: allowedProductionOrigins,
        ENABLE_DEMO: process.env.ENABLE_DEMO,
        GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
        SMS_PROVIDER: process.env.SMS_PROVIDER || "console",
        TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
        TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
        TWILIO_FROM: process.env.TWILIO_FROM,
        REQUIRE_PHONE_AT_SIGNUP: process.env.REQUIRE_PHONE_AT_SIGNUP !== "false",
        ENABLE_SMS_LOGIN: process.env.ENABLE_SMS_LOGIN !== undefined
            ? (process.env.ENABLE_SMS_LOGIN === "true" || process.env.ENABLE_SMS_LOGIN === "1")
            : (nodeEnv !== "production"),
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY,
        AI_MODEL: process.env.AI_MODEL || "gemini-2.0-flash"
    };
}

const config = validateEnv();

module.exports = config;
module.exports.validateEnv = validateEnv;

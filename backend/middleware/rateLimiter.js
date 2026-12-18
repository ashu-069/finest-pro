const rateLimit = require("express-rate-limit");

/**
 * Strict rate limiter for sensitive authentication endpoints:
 * 10 requests per 15 minutes per IP on:
 * - /api/auth/login
 * - /api/auth/register
 * - /api/auth/forgot-password
 * - /api/auth/reset-password
 *
 * Automatically skipped in test mode unless x-test-rate-limit header is provided.
 */
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: "Too many authentication attempts from this IP. Please try again after 15 minutes."
    },
    skip: (req) => process.env.NODE_ENV === "test" && !req.headers["x-test-rate-limit"]
});

/**
 * Looser rate limiter for general API endpoints:
 * 300 requests per 15 minutes per IP on the rest of /api
 */
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: "Too many requests from this IP. Please try again after 15 minutes."
    },
    skip: (req) => process.env.NODE_ENV === "test" && !req.headers["x-test-rate-limit"]
});

module.exports = {
    authLimiter,
    apiLimiter
};

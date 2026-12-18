const jwt = require("jsonwebtoken");

/**
 * Authentication Middleware
 * Validates the JSON Web Token (JWT) sent in the Authorization header.
 * Attaches the authenticated user payload to req.user for downstream route handlers.
 *
 * Header format expected:
 *   Authorization: Bearer <jwt_token>
 */
const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.header("Authorization");

        // Check if Authorization header exists
        if (!authHeader) {
            return res.status(401).json({
                success: false,
                error: "Access denied. No Authorization header provided."
            });
        }

        // Verify Bearer format
        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                error: "Invalid token format. Format must be 'Bearer <token>'."
            });
        }

        // Extract token
        const token = authHeader.substring(7).trim();
        if (!token) {
            return res.status(401).json({
                success: false,
                error: "Access denied. Token is empty."
            });
        }

        // Verify token with secret key from config module
        const config = require("../config/env");
        const decoded = jwt.verify(token, config.JWT_SECRET);

        // Attach user info (id, email, name) to request object
        req.user = decoded;
        next();
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                error: "Session expired. Please log in again."
            });
        }

        return res.status(401).json({
            success: false,
            error: "Invalid authentication token."
        });
    }
};

module.exports = authMiddleware;

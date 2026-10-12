/**
 * Centralized Error Handling Middleware
 * Intercepts uncaught errors and formats consistent JSON responses.
 * Handles common Mongoose errors (ValidationError, CastError, Duplicate Keys).
 */
const errorHandler = (err, req, res, next) => {
    // Log error for debugging during development
    console.error("❌ [API Error]:", err.message || err);

    // Mongoose Validation Error (e.g. required field missing or failed regex)
    if (err.name === "ValidationError") {
        const messages = Object.values(err.errors).map(val => val.message);
        return res.status(400).json({
            success: false,
            error: "Validation failed",
            details: messages
        });
    }

    // Mongoose CastError (e.g. invalid MongoDB ObjectId format in route parameter)
    if (err.name === "CastError") {
        return res.status(400).json({
            success: false,
            error: `Invalid resource identifier: '${err.value}'`
        });
    }

    // MongoDB Duplicate Key Error (e.g. attempting to register with existing email)
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue || {})[0] || "field";
        return res.status(400).json({
            success: false,
            error: `A record with this ${field} already exists.`
        });
    }

    // JSON parse error (malformed request body)
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            error: "Malformed JSON payload provided in request body."
        });
    }

    // Default 500 Internal Server Error
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
        success: false,
        error: err.message || "An unexpected internal server error occurred."
    });
};

module.exports = errorHandler;

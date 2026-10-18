/**
 * ====================================================================
 *                 FinNest - Backend REST API Server
 * ====================================================================
 * Built with:
 *   - Node.js & Express (Web framework & routing)
 *   - MongoDB & Mongoose (Document database & schema modeling)
 *   - JWT (Stateless authentication tokens)
 *   - bcryptjs (Cryptographic password hashing)
 *   - CORS (Cross-Origin Resource Sharing for frontend integration)
 * ====================================================================
 */

require("dotenv").config();
const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const frontendPath = path.join(__dirname, "..");

// Import route modules
const authRoutes = require("./routes/auth");
const transactionRoutes = require("./routes/transactions");
const budgetRoutes = require("./routes/budgets");
const savingsGoalRoutes = require("./routes/savingsGoal");

// Import centralized error handler middleware
const errorHandler = require("./middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/finnest";

// ==========================================
// 1. Core Global Middleware
// ==========================================

// Build allowed origins list from environment variables and local dev defaults
const allowedOrigins = [
    process.env.FRONTEND_URL,
    process.env.CORS_ORIGIN,
    "http://localhost:3000",
    "http://localhost:5000",
    "http://localhost:5500",
    "http://localhost:5501",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5500",
    "http://127.0.0.1:5501"
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (e.g. Postman/curl) or 'null' (file:// URLs)
        if (!origin || origin === "null") return callback(null, true);

        // Allow all in development or if wildcard is explicitly specified
        if (process.env.NODE_ENV !== "production" || allowedOrigins.includes("*")) {
            return callback(null, true);
        }

        // Allow configured frontend origin or popular cloud deployment domains (*.netlify.app, *.vercel.app, *.onrender.com, etc.)
        let hostname = "";
        try {
            hostname = new URL(origin).hostname;
        } catch (_) {}

        const isAllowedCloudDomain = /\.(netlify\.app|vercel\.app|onrender\.com|railway\.app|koyeb\.app|github\.io)$/.test(hostname);
        if (allowedOrigins.includes(origin) || isAllowedCloudDomain) {
            return callback(null, true);
        }

        return callback(new Error(`CORS policy blocked access from origin: ${origin}`));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

// Parse incoming JSON payloads
app.use(express.json());

// Parse incoming URL-encoded form data
app.use(express.urlencoded({ extended: true }));

// Lightweight request logging for development (silenced in test mode)
app.use((req, res, next) => {
    if (process.env.NODE_ENV !== "test") {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
    }
    next();
});

// ==========================================
// 2. Static Frontend & Health Check Endpoints
// ==========================================

// Serve static frontend assets (index.html, dashboard.html, css, js, assets)
app.use(express.static(frontendPath));

app.get("/api", (req, res) => {
    res.json({
        success: true,
        project: "FinNest Personal Finance API",
        version: "1.0.0",
        message: "API server is up and healthy. See /api/health for database status.",
        endpoints: {
            health: "/api/health",
            auth: "/api/auth",
            transactions: "/api/transactions",
            budgets: "/api/budgets",
            savingsGoal: "/api/savings-goal"
        }
    });
});

app.get("/api/health", (req, res) => {
    const dbState = mongoose.connection.readyState;
    const states = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };

    res.json({
        status: "ok",
        uptime: process.uptime(),
        database: states[dbState] || "unknown",
        timestamp: new Date().toISOString()
    });
});

// Ensure database connection for serverless invocations (e.g. Vercel)
app.use(async (req, res, next) => {
    if (mongoose.connection.readyState === 0 && process.env.MONGO_URI) {
        try {
            await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
        } catch (e) {
            console.warn("⚠️ [Serverless] Database connection attempt:", e.message);
        }
    }
    next();
});

// ==========================================
// 3. API Routes
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/savings-goal", savingsGoalRoutes);

// ==========================================
// 4. 404 Route Not Found Handler
// ==========================================

app.use((req, res) => {
    if (req.originalUrl.startsWith("/api")) {
        return res.status(404).json({
            success: false,
            error: `API endpoint not found: ${req.method} ${req.originalUrl}`
        });
    }
    res.status(404).sendFile(path.join(frontendPath, "index.html"));
});

// ==========================================
// 5. Centralized Error Handler Middleware
// ==========================================

app.use(errorHandler);

// ==========================================
// 6. Database Connection & Server Startup
// ==========================================

// Import demo seeder
const { seedDemoData } = require("./seed");

let inMemoryMongo = null;

async function startServer() {
    try {
        // Attempt to connect to configured MONGO_URI with a 3-second timeout
        console.log(`📡 [MongoDB] Connecting to database (${MONGO_URI})...`);
        await mongoose.connect(MONGO_URI, {
            serverSelectionTimeoutMS: 3000
        });
        console.log("✅ [MongoDB] Successfully connected to database.");
    } catch (err) {
        console.warn(`⚠️ [MongoDB] Could not connect to '${MONGO_URI}': ${err.message}`);

        // If local MongoDB isn't running and not in production, automatically fall back to in-memory database
        if (process.env.NODE_ENV !== "production") {
            try {
                console.log("⚡ [MongoDB] Starting embedded in-memory MongoDB server for local development...");
                const { MongoMemoryServer } = require("mongodb-memory-server");
                inMemoryMongo = await MongoMemoryServer.create();
                const memoryUri = inMemoryMongo.getUri();
                await mongoose.connect(memoryUri);
                console.log(`✅ [MongoDB] In-memory database ready! URI: ${memoryUri}`);
                console.log("💡 [Tip] To persist data across server restarts, configure a cloud MongoDB Atlas URI in backend/.env");
            } catch (memErr) {
                console.error("❌ [MongoDB] In-memory database fallback failed:", memErr.message);
                console.log("ℹ️ [Tip] Ensure MongoDB is running locally, or configure a valid MONGO_URI in backend/.env");
            }
        } else {
            console.error("❌ [MongoDB] Please ensure a valid MONGO_URI is configured in production.");
        }
    }

    // Seed demo data if connected to database
    if (mongoose.connection.readyState === 1) {
        try {
            await seedDemoData();
        } catch (seedErr) {
            console.warn("⚠️ [Seed] Demo seeding encountered an issue:", seedErr.message);
        }
    } else {
        console.log("⚠️ [Server] Running in offline-DB mode (database not connected).");
    }

    const server = app.listen(PORT, () => {
        console.log(`🚀 [Server] FinNest API server running on port ${PORT}`);
        console.log(`📡 [Health] http://localhost:${PORT}/api/health`);
    });

    // Graceful shutdown handling
    const shutdown = async () => {
        console.log("\n🛑 [Server] Gracefully shutting down...");
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
        if (inMemoryMongo) {
            await inMemoryMongo.stop();
        }
        server.close(() => {
            console.log("👋 [Server] Process terminated cleanly.");
            process.exit(0);
        });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}

// Only auto-connect and listen when running directly as a standalone server (not in tests or Vercel serverless)
if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
    startServer();
}

module.exports = app;

const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

/**
 * Helper to generate JWT token for a user
 */
const generateToken = (user) => {
    const payload = {
        id: user._id.toString(),
        name: user.name,
        email: user.email
    };
    const secret = process.env.JWT_SECRET || "fallback_dev_secret_key";
    const expiresIn = process.env.JWT_EXPIRES_IN || "7d";

    return jwt.sign(payload, secret, { expiresIn });
};

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user account, hash password with bcrypt, and return JWT
 * @access  Public
 */
router.post("/register", async (req, res, next) => {
    try {
        const { name, email, password } = req.body;

        // Input validation
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                error: "Please provide all required fields: name, email, and password."
            });
        }

        const trimmedName = name.trim();
        const trimmedEmail = email.trim().toLowerCase();

        if (trimmedName.length < 2) {
            return res.status(400).json({
                success: false,
                error: "Name must be at least 2 characters long."
            });
        }

        // Email regex check
        const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
        if (!emailRegex.test(trimmedEmail)) {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid email address."
            });
        }

        if (password.length < 4) {
            return res.status(400).json({
                success: false,
                error: "Password must be at least 4 characters long."
            });
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email: trimmedEmail });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                error: "An account with this email already exists. Please log in instead."
            });
        }

        // Create user (password is automatically hashed via Mongoose pre-save hook)
        const user = new User({
            name: trimmedName,
            email: trimmedEmail,
            password: password
        });

        await user.save();

        // Generate JWT token
        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: "User registered successfully.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user credentials, verify bcrypt hash, and return JWT
 * @access  Public
 */
router.post("/login", async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // Input validation
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                error: "Please provide both email and password."
            });
        }

        const trimmedEmail = email.trim().toLowerCase();

        // Find user by email
        const user = await User.findOne({ email: trimmedEmail });
        if (!user) {
            return res.status(401).json({
                success: false,
                error: "Invalid email or password. Please try again."
            });
        }

        // Verify password using bcrypt compare method
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                error: "Invalid email or password. Please try again."
            });
        }

        // Generate JWT token
        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get currently authenticated user's profile info from JWT
 * @access  Private (Protected by JWT Auth Middleware)
 */
router.get("/me", authMiddleware, async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select("-password");
        if (!user) {
            return res.status(401).json({
                success: false,
                error: "User not found or session has expired. Please log in again."
            });
        }

        return res.status(200).json({
            success: true,
            user
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   PUT /api/auth/profile
 * @desc    Update authenticated user's profile info (name, email, password)
 * @access  Private (Protected by JWT Auth Middleware)
 */
router.put("/profile", authMiddleware, async (req, res, next) => {
    try {
        const { name, email, password } = req.body;
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: "User not found."
            });
        }

        if (name && name.trim()) user.name = name.trim();
        if (email && email.trim()) user.email = email.trim().toLowerCase();
        if (password && password.trim().length >= 4) user.password = password.trim();

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/demo
 * @desc    Quick demo login: guarantees demo user & initial financial data exist and returns JWT
 * @access  Public
 */
router.post("/demo", async (req, res, next) => {
    try {
        const { seedDemoData } = require("../seed");
        const user = await seedDemoData();
        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Demo account authenticated successfully.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/google
 * @desc    Simulated Google OAuth authentication: finds or creates user and returns JWT
 * @access  Public
 */
router.post("/google", async (req, res, next) => {
    try {
        const { name, email } = req.body;
        if (!email) {
            return res.status(400).json({
                success: false,
                error: "Google email is required."
            });
        }

        const trimmedEmail = email.trim().toLowerCase();
        let user = await User.findOne({ email: trimmedEmail });

        if (!user) {
            user = new User({
                name: name || "Google User",
                email: trimmedEmail,
                password: "google-oauth-" + Math.random().toString(36).substring(2)
            });
            await user.save();
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: `Signed in as ${user.name}`,
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/check-email
 * @desc    Verify if an email belongs to a registered user for password reset
 * @access  Public
 */
router.post("/check-email", async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({
                success: false,
                error: "Please provide an email address."
            });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() });
        if (!user) {
            return res.status(404).json({
                success: false,
                error: "No FinNest account found with that email."
            });
        }

        return res.status(200).json({
            success: true,
            exists: true,
            name: user.name
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/reset-password
 * @desc    Update user password directly in MongoDB by email
 * @access  Public
 */
router.post("/reset-password", async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                error: "Please provide both email and a new password."
            });
        }

        if (password.length < 4) {
            return res.status(400).json({
                success: false,
                error: "Password must be at least 4 characters long."
            });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() });
        if (!user) {
            return res.status(404).json({
                success: false,
                error: "No FinNest account found with that email."
            });
        }

        user.password = password;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Password updated successfully."
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

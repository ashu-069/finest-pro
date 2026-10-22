const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const sendEmail = require("../utils/sendEmail");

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
 * @desc    Verify Google ID token with OAuth2Client, find or create user, and return JWT
 * @access  Public
 */
router.post("/google", async (req, res, next) => {
    try {
        const { idToken } = req.body;

        if (!process.env.GOOGLE_CLIENT_ID) {
            return res.status(503).json({
                success: false,
                error: "Google authentication is not configured on this server."
            });
        }

        if (!idToken) {
            return res.status(400).json({
                success: false,
                error: "Google ID token is required."
            });
        }

        const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
        let ticket;
        try {
            ticket = await client.verifyIdToken({
                idToken,
                audience: process.env.GOOGLE_CLIENT_ID
            });
        } catch (verifyErr) {
            return res.status(401).json({
                success: false,
                error: "Invalid Google ID token."
            });
        }

        const payload = ticket.getPayload();
        if (!payload || !payload.email_verified) {
            return res.status(401).json({
                success: false,
                error: "Google email is not verified."
            });
        }

        const trimmedEmail = payload.email.trim().toLowerCase();
        let user = await User.findOne({ email: trimmedEmail });

        if (!user) {
            user = new User({
                name: payload.name || trimmedEmail.split("@")[0],
                email: trimmedEmail,
                googleId: payload.sub,
                password: crypto.randomBytes(32).toString("hex")
            });
            await user.save();
        } else if (!user.googleId) {
            user.googleId = payload.sub;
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
 * @route   POST /api/auth/forgot-password
 * @desc    Generate a single-use SHA-256 hashed password reset token and send email
 * @access  Public
 */
router.post("/forgot-password", async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email || typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                error: "Please provide an email address."
            });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() });
        if (user) {
            const token = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

            user.resetPasswordTokenHash = tokenHash;
            user.resetPasswordExpires = Date.now() + 15 * 60 * 1000; // 15 minutes expiry
            await user.save();

            const frontendBase = (process.env.FRONTEND_URL || "http://localhost:5000").replace(/\/+$/, "");
            const resetLink = `${frontendBase}/reset-password.html?token=${token}`;

            try {
                await sendEmail({
                    to: user.email,
                    subject: "FinNest Password Reset",
                    text: `You requested a password reset for your FinNest account.\n\nPlease use the link below to reset your password within 15 minutes:\n\n${resetLink}\n\nIf you did not request this, please ignore this email.`,
                    html: `
                        <div style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;background:#0d1f3c;color:#f8fafc;border-radius:16px;">
                            <h2 style="color:#60A5FA;margin-top:0;">FinNest Password Reset</h2>
                            <p style="font-size:15px;line-height:1.6;color:#cbd5e1;">You requested a password reset for your FinNest account. Click the button below to set a new password. This link is valid for <strong>15 minutes</strong>.</p>
                            <p style="margin:28px 0;text-align:center;">
                                <a href="${resetLink}" style="background:linear-gradient(135deg,#2563EB,#7C3AED);color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:10px;font-weight:600;display:inline-block;">Reset Password</a>
                            </p>
                            <p style="font-size:12px;line-height:1.6;color:#94a3b8;">Or copy and paste this link in your browser:<br><a href="${resetLink}" style="color:#93c5fd;word-break:break-all;">${resetLink}</a></p>
                            <p style="font-size:12px;color:#64748b;margin-top:24px;">If you did not make this request, you can safely ignore this email.</p>
                        </div>
                    `,
                    resetUrl: resetLink
                });
            } catch (emailErr) {
                console.error("Failed to send reset email:", emailErr.message);
            }
        }

        return res.status(200).json({
            success: true,
            message: "If an account exists, a reset link has been sent"
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/reset-password
 * @desc    Verify single-use token and update password
 * @access  Public
 */
router.post("/reset-password", async (req, res, next) => {
    try {
        const { token, password } = req.body;
        if (!token || !password) {
            return res.status(400).json({
                success: false,
                error: "Please provide both reset token and a new password."
            });
        }

        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        const user = await User.findOne({
            resetPasswordTokenHash: tokenHash,
            resetPasswordExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                error: "Invalid or expired password reset token."
            });
        }

        // Validate password: min 8 characters, at least one letter and one number
        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
        if (!passwordRegex.test(password)) {
            return res.status(400).json({
                success: false,
                error: "Password must be at least 8 characters long and contain at least one letter and one number."
            });
        }

        user.password = password;
        user.resetPasswordTokenHash = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Password reset successful."
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

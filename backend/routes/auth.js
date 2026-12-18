const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const config = require("../config/env");
const User = require("../models/User");
const PendingSignup = require("../models/PendingSignup");
const PendingPhoneVerification = require("../models/PendingPhoneVerification");
const PendingPhoneLogin = require("../models/PendingPhoneLogin");
const SmsLog = require("../models/SmsLog");
const authMiddleware = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");
const { validate, loginSchema, profileUpdateSchema } = require("../middleware/validate");
const sendEmail = require("../utils/sendEmail");
const { sendOtpEmail } = require("../utils/sendEmail");
const { normalizePhone } = require("../utils/phone");
const { generateOtp, hashOtp, verifyOtp } = require("../utils/otp");
const sendSms = require("../utils/sms");

const router = express.Router();

// Pre-computed dummy bcrypt hash to take uniform execution time and prevent user enumeration
const DUMMY_HASH = bcrypt.hashSync("finnest_timing_safe_dummy_password_2026", 10);
const GENERIC_LOGIN_ERROR = "Invalid email or password. Please try again.";

/**
 * Helper to generate JWT token for a user
 */
const generateToken = (user) => {
    const payload = {
        id: user._id.toString(),
        name: user.name,
        email: user.email
    };
    return jwt.sign(payload, config.JWT_SECRET, { expiresIn: config.JWT_EXPIRES_IN });
};

const getClientIp = (req) => {
    return req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || "127.0.0.1";
};

/**
 * Abuse limits on SMS dispatches:
 * - max 3 SMS sends per phone number per hour
 * - max 5 SMS sends per IP per hour
 * - max 3 SMS sends per pending signup
 * - max 10 SMS sends per user per day
 */
async function checkSmsLimit({ phone, ip, pending, userId }) {
    if (pending && (pending.smsSendCount || 0) >= 3) {
        const err = new Error("Maximum SMS limit reached for this registration (3 SMS max).");
        err.statusCode = 429;
        throw err;
    }

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const phoneCount = await SmsLog.countDocuments({ phone, createdAt: { $gte: oneHourAgo } });
    if (phoneCount >= 3) {
        const err = new Error("Too many SMS requests for this phone number. Please try again after an hour.");
        err.statusCode = 429;
        throw err;
    }

    const ipCount = await SmsLog.countDocuments({ ip, createdAt: { $gte: oneHourAgo } });
    if (ipCount >= 5) {
        const err = new Error("Too many SMS requests from this IP address. Please try again after an hour.");
        err.statusCode = 429;
        throw err;
    }

    if (userId) {
        const userCount = await SmsLog.countDocuments({ user: userId, createdAt: { $gte: oneDayAgo } });
        if (userCount >= 10) {
            const err = new Error("Daily SMS limit reached for your account (10 SMS max per day).");
            err.statusCode = 429;
            throw err;
        }
    }
}

/**
 * @route   POST /api/auth/register
 * @desc    Deprecated direct registration endpoint (returns 410 Gone)
 * @access  Public
 */
router.post("/register", (req, res) => {
    return res.status(410).json({
        success: false,
        error: "Direct registration is deprecated. Please use the two-step verification flow starting at /api/auth/register/start."
    });
});

/**
 * @route   POST /api/auth/register/start
 * @desc    Step 1: Validate input, create/replace PendingSignup, and email 6-digit verification code.
 * @access  Public (Rate limited)
 */
router.post("/register/start", authLimiter, async (req, res, next) => {
    try {
        const { name, email, phone, password } = req.body;

        if (!name || typeof name !== "string" || name.trim().length < 2) {
            return res.status(400).json({
                success: false,
                error: "Name must be at least 2 characters long."
            });
        }

        const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
        if (!email || typeof email !== "string" || !emailRegex.test(email.trim().toLowerCase())) {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid email address."
            });
        }

        const normalizedPhone = normalizePhone(phone, "IN");
        if (!normalizedPhone) {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid phone number."
            });
        }

        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
        if (!password || typeof password !== "string" || !passwordRegex.test(password)) {
            return res.status(400).json({
                success: false,
                error: "Password must be at least 8 characters long and contain at least one letter and one number."
            });
        }

        const trimmedEmail = email.trim().toLowerCase();
        const trimmedName = name.trim();

        // Check if a User already has this email or phone
        const existingUser = await User.findOne({
            $or: [{ email: trimmedEmail }, { phone: normalizedPhone }]
        });

        // Don't reveal which emails/phones are registered; return identical generic 200 and send nothing
        if (existingUser) {
            return res.status(200).json({
                success: true,
                message: "If these details can be registered, a verification code has been sent to your email."
            });
        }

        // Generate email OTP and hash
        const emailOtp = generateOtp();
        const emailOtpHash = hashOtp(emailOtp);

        // Pre-hash password with bcrypt BEFORE storing in PendingSignup
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        await PendingSignup.findOneAndUpdate(
            { email: trimmedEmail },
            {
                $set: {
                    email: trimmedEmail,
                    phone: normalizedPhone,
                    name: trimmedName,
                    passwordHash,
                    emailOtpHash,
                    emailOtpExpiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
                    emailAttempts: 0,
                    emailVerified: false,
                    phoneAttempts: 0,
                    phoneVerified: false,
                    emailLastSentAt: new Date(),
                    smsSendCount: 0,
                    createdAt: new Date()
                },
                $unset: {
                    phoneOtpHash: 1,
                    phoneOtpExpiresAt: 1,
                    phoneLastSentAt: 1
                }
            },
            { upsert: true, new: true }
        );

        // Email the 6-digit code (do NOT send SMS yet)
        await sendOtpEmail(trimmedEmail, emailOtp);

        return res.status(200).json({
            success: true,
            message: "If these details can be registered, a verification code has been sent to your email."
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/register/verify-email
 * @desc    Step 2: Verify email code. On success, trigger phone SMS code (or create user if phone not required).
 * @access  Public (Rate limited)
 */
router.post("/register/verify-email", authLimiter, async (req, res, next) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                error: "Please provide both email and verification code."
            });
        }

        const trimmedEmail = String(email).trim().toLowerCase();
        const pending = await PendingSignup.findOne({ email: trimmedEmail });

        if (!pending || !pending.emailOtpExpiresAt || pending.emailOtpExpiresAt.getTime() < Date.now()) {
            return res.status(400).json({
                success: false,
                error: "Verification code has expired or registration request not found. Please start again."
            });
        }

        if (pending.emailAttempts >= 5) {
            await PendingSignup.deleteOne({ _id: pending._id });
            return res.status(429).json({
                success: false,
                error: "Too many failed attempts. Please start registration again."
            });
        }

        const isMatch = verifyOtp(String(otp).trim(), pending.emailOtpHash);
        if (!isMatch) {
            pending.emailAttempts = (pending.emailAttempts || 0) + 1;
            if (pending.emailAttempts >= 5) {
                await PendingSignup.deleteOne({ _id: pending._id });
                return res.status(429).json({
                    success: false,
                    error: "Too many failed attempts. Please start registration again."
                });
            }
            await pending.save();
            const remaining = 5 - pending.emailAttempts;
            return res.status(400).json({
                success: false,
                error: `Invalid verification code. ${remaining} attempt(s) remaining.`
            });
        }

        pending.emailVerified = true;

        if (config.REQUIRE_PHONE_AT_SIGNUP) {
            const clientIp = getClientIp(req);
            // Check SMS limits before dispatching SMS
            await checkSmsLimit({ phone: pending.phone, ip: clientIp, pending });

            const phoneOtp = generateOtp();
            pending.phoneOtpHash = hashOtp(phoneOtp);
            pending.phoneOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
            pending.phoneAttempts = 0;
            pending.phoneLastSentAt = new Date();
            pending.smsSendCount = (pending.smsSendCount || 0) + 1;

            await pending.save();
            await SmsLog.create({ phone: pending.phone, ip: clientIp });
            await sendSms(pending.phone, `Your FinNest verification code is: ${phoneOtp}. Valid for 10 minutes.`);

            return res.status(200).json({
                success: true,
                next: "phone",
                message: "Email verified successfully. A verification code has been sent to your phone."
            });
        } else {
            // Phone verification not required: create account immediately
            const user = new User({
                name: pending.name,
                email: pending.email,
                phone: pending.phone,
                password: pending.passwordHash,
                emailVerified: true,
                phoneVerified: false
            });
            await user.save();
            await PendingSignup.deleteOne({ _id: pending._id });
            const token = generateToken(user);

            return res.status(201).json({
                success: true,
                message: "User registered successfully.",
                token,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    phone: user.phone,
                    emailVerified: user.emailVerified,
                    phoneVerified: user.phoneVerified
                }
            });
        }
    } catch (err) {
        if (err.statusCode === 429) {
            return res.status(429).json({
                success: false,
                error: err.message
            });
        }
        next(err);
    }
});

/**
 * @route   POST /api/auth/register/verify-phone
 * @desc    Step 3: Verify phone code. On success, creates User using stored bcrypt hash as-is.
 * @access  Public (Rate limited)
 */
router.post("/register/verify-phone", authLimiter, async (req, res, next) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                error: "Please provide both email and verification code."
            });
        }

        const trimmedEmail = String(email).trim().toLowerCase();
        const pending = await PendingSignup.findOne({ email: trimmedEmail });

        if (!pending || !pending.phoneOtpExpiresAt || pending.phoneOtpExpiresAt.getTime() < Date.now()) {
            return res.status(400).json({
                success: false,
                error: "Verification code has expired or registration request not found. Please start again."
            });
        }

        // Requires emailVerified === true
        if (!pending.emailVerified) {
            return res.status(400).json({
                success: false,
                error: "Email must be verified before verifying phone number."
            });
        }

        // Check attempts
        if (pending.phoneAttempts >= 5) {
            await PendingSignup.deleteOne({ _id: pending._id });
            return res.status(429).json({
                success: false,
                error: "Too many failed attempts. Please start registration again."
            });
        }

        const isMatch = verifyOtp(String(otp).trim(), pending.phoneOtpHash);
        if (!isMatch) {
            pending.phoneAttempts = (pending.phoneAttempts || 0) + 1;
            if (pending.phoneAttempts >= 5) {
                await PendingSignup.deleteOne({ _id: pending._id });
                return res.status(429).json({
                    success: false,
                    error: "Too many failed attempts. Please start registration again."
                });
            }
            await pending.save();
            const remaining = 5 - pending.phoneAttempts;
            return res.status(400).json({
                success: false,
                error: `Invalid verification code. ${remaining} attempt(s) remaining.`
            });
        }

        // Create the User with stored bcrypt hash used as-is (pre-save hook will not re-hash)
        const user = new User({
            name: pending.name,
            email: pending.email,
            phone: pending.phone,
            password: pending.passwordHash,
            emailVerified: true,
            phoneVerified: true
        });

        await user.save();
        await PendingSignup.deleteOne({ _id: pending._id });
        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: "User registered successfully.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                emailVerified: user.emailVerified,
                phoneVerified: user.phoneVerified
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/register/resend
 * @desc    Resend OTP for email or phone channel with 60-second cooldown
 * @access  Public (Rate limited)
 */
router.post("/register/resend", authLimiter, async (req, res, next) => {
    try {
        const { email, channel } = req.body;

        if (!email || !channel || !["email", "phone"].includes(channel)) {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid email and channel ('email' or 'phone')."
            });
        }

        const trimmedEmail = String(email).trim().toLowerCase();
        const pending = await PendingSignup.findOne({ email: trimmedEmail });

        // Always return generic response when no pending signup exists
        if (!pending) {
            return res.status(200).json({
                success: true,
                message: "If a pending registration exists, a new code has been sent."
            });
        }

        // Channel 'phone' is only allowed after email is verified
        if (channel === "phone" && !pending.emailVerified) {
            return res.status(400).json({
                success: false,
                error: "Please verify your email before requesting a phone verification code."
            });
        }

        // 60-second cooldown per channel
        const lastSent = channel === "email" ? pending.emailLastSentAt : pending.phoneLastSentAt;
        if (lastSent) {
            const elapsed = Math.floor((Date.now() - new Date(lastSent).getTime()) / 1000);
            if (elapsed < 60) {
                const remaining = 60 - elapsed;
                return res.status(429).json({
                    success: false,
                    error: `Please wait ${remaining} seconds before requesting another code.`
                });
            }
        }

        if (channel === "email") {
            const code = generateOtp();
            pending.emailOtpHash = hashOtp(code);
            pending.emailOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
            pending.emailAttempts = 0;
            pending.emailLastSentAt = new Date();
            await pending.save();

            await sendOtpEmail(pending.email, code);

            return res.status(200).json({
                success: true,
                message: "Verification code resent."
            });
        } else {
            const clientIp = getClientIp(req);
            // Check SMS limits
            await checkSmsLimit({ phone: pending.phone, ip: clientIp, pending });

            const code = generateOtp();
            pending.phoneOtpHash = hashOtp(code);
            pending.phoneOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
            pending.phoneAttempts = 0;
            pending.phoneLastSentAt = new Date();
            pending.smsSendCount = (pending.smsSendCount || 0) + 1;

            await pending.save();
            await SmsLog.create({ phone: pending.phone, ip: clientIp });
            await sendSms(pending.phone, `Your FinNest verification code is: ${code}. Valid for 10 minutes.`);

            return res.status(200).json({
                success: true,
                message: "Verification code resent."
            });
        }
    } catch (err) {
        if (err.statusCode === 429) {
            return res.status(429).json({
                success: false,
                error: err.message
            });
        }
        next(err);
    }
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user credentials by email or verified phone, verify bcrypt hash, and return JWT
 * @access  Public (Rate limited)
 */
router.post("/login", authLimiter, validate(loginSchema), async (req, res, next) => {
    try {
        const rawIdentifier = (req.body.identifier || req.body.email || "").trim();
        const password = req.body.password;

        if (!rawIdentifier || !password) {
            return res.status(400).json({
                success: false,
                error: "Please provide both email and password."
            });
        }

        let user = null;

        if (rawIdentifier.includes("@")) {
            user = await User.findOne({ email: rawIdentifier.toLowerCase() });
        } else {
            const normalizedPhone = normalizePhone(rawIdentifier, "IN");
            if (normalizedPhone) {
                // Must find user whose phone matches AND phoneVerified is true
                user = await User.findOne({ phone: normalizedPhone, phoneVerified: true });
            }
        }

        if (!user) {
            // Run bcrypt compare against dummy hash to take uniform execution time and prevent timing attacks
            await bcrypt.compare(password, DUMMY_HASH);
            return res.status(401).json({
                success: false,
                error: GENERIC_LOGIN_ERROR
            });
        }

        // Verify password using bcrypt compare method
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                error: GENERIC_LOGIN_ERROR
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
                email: user.email,
                phone: user.phone,
                emailVerified: user.emailVerified,
                phoneVerified: user.phoneVerified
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
 *          Requires currentPassword when changing email or password.
 *          Rejects email collisions with 409 Conflict.
 * @access  Private (Protected by JWT Auth Middleware)
 */
router.put("/profile", authMiddleware, validate(profileUpdateSchema), async (req, res, next) => {
    try {
        const { name, email, password, currentPassword } = req.body;
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: "User not found."
            });
        }

        const isChangingEmail = email && email.trim().toLowerCase() !== user.email;
        const isChangingPassword = Boolean(password && password.trim());

        // Require and verify currentPassword when modifying email or password
        if (isChangingEmail || isChangingPassword) {
            if (!currentPassword) {
                return res.status(400).json({
                    success: false,
                    error: "Current password is required to change email or password."
                });
            }

            const isMatch = await user.comparePassword(currentPassword);
            if (!isMatch) {
                return res.status(400).json({
                    success: false,
                    error: "Incorrect current password."
                });
            }
        }

        // Email conflict check: reject with 409 if email already belongs to another user
        if (isChangingEmail) {
            const trimmedEmail = email.trim().toLowerCase();
            const existingUser = await User.findOne({
                email: trimmedEmail,
                _id: { $ne: user._id }
            });

            if (existingUser) {
                return res.status(409).json({
                    success: false,
                    error: "An account with this email already exists."
                });
            }
            user.email = trimmedEmail;
        }

        // Password policy check
        if (isChangingPassword) {
            const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
            if (!passwordRegex.test(password.trim())) {
                return res.status(400).json({
                    success: false,
                    error: "Password must be at least 8 characters long and contain at least one letter and one number."
                });
            }
            user.password = password.trim();
        }

        if (name && name.trim()) {
            user.name = name.trim();
        }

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
 * @desc    Quick demo login: guarantees demo user & initial financial data exist and returns JWT.
 *          Only enabled when ENABLE_DEMO=true or NODE_ENV !== "production".
 * @access  Public
 */
router.post("/demo", async (req, res, next) => {
    try {
        const isDemoAllowed = config.ENABLE_DEMO === "true" || config.NODE_ENV !== "production";
        if (!isDemoAllowed) {
            return res.status(403).json({
                success: false,
                error: "Demo login is disabled in production."
            });
        }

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
                password: crypto.randomBytes(32).toString("hex"),
                emailVerified: true,
                phoneVerified: false
            });
            await user.save();
        } else if (!user.googleId) {
            user.googleId = payload.sub;
            user.emailVerified = true;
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
router.post("/forgot-password", authLimiter, async (req, res, next) => {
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

            const frontendBase = (config.FRONTEND_URL || "http://localhost:5000").replace(/\/+$/, "");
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
router.post("/reset-password", authLimiter, async (req, res, next) => {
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

/**
 * @route   POST /api/auth/phone/start
 * @desc    Send SMS code to verify/change phone number in Settings
 * @access  Private (Protected by JWT Auth Middleware, Rate limited)
 */
router.post("/phone/start", authLimiter, authMiddleware, async (req, res, next) => {
    try {
        const { phone } = req.body;

        if (!phone || typeof phone !== "string") {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid phone number."
            });
        }

        const normalizedPhone = normalizePhone(phone, "IN");
        if (!normalizedPhone) {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid phone number."
            });
        }

        const genericSuccessMessage = "If this phone number can be verified, a verification code has been sent via SMS.";

        // If another user already has this number verified, return generic success message and send nothing
        const existingVerified = await User.findOne({
            phone: normalizedPhone,
            phoneVerified: true,
            _id: { $ne: req.user.id }
        });

        if (existingVerified) {
            return res.status(200).json({
                success: true,
                message: genericSuccessMessage
            });
        }

        // Check 60-second cooldown on recent sends for this user
        const existingPending = await PendingPhoneVerification.findOne({ user: req.user.id });
        if (existingPending && existingPending.lastSentAt) {
            const elapsed = Math.floor((Date.now() - new Date(existingPending.lastSentAt).getTime()) / 1000);
            if (elapsed < 60) {
                return res.status(429).json({
                    success: false,
                    error: `Please wait ${60 - elapsed} seconds before requesting another code.`
                });
            }
        }

        const clientIp = getClientIp(req);
        // Apply SMS abuse limits (per phone, per IP, and 10 per user per day)
        await checkSmsLimit({ phone: normalizedPhone, ip: clientIp, userId: req.user.id });

        const otp = generateOtp();
        const otpHash = hashOtp(otp);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        await PendingPhoneVerification.findOneAndUpdate(
            { user: req.user.id },
            {
                $set: {
                    user: req.user.id,
                    phone: normalizedPhone,
                    otpHash,
                    expiresAt,
                    attempts: 0,
                    lastSentAt: new Date(),
                    createdAt: new Date()
                }
            },
            { upsert: true, new: true }
        );

        await SmsLog.create({ phone: normalizedPhone, ip: clientIp, user: req.user.id });
        await sendSms(normalizedPhone, `Your FinNest verification code is: ${otp}. Valid for 10 minutes.`);

        return res.status(200).json({
            success: true,
            message: genericSuccessMessage
        });
    } catch (err) {
        if (err.statusCode === 429) {
            return res.status(429).json({
                success: false,
                error: err.message
            });
        }
        next(err);
    }
});

/**
 * @route   POST /api/auth/phone/verify
 * @desc    Verify SMS OTP code and update user's phone in Settings (max 5 attempts, timing-safe check)
 * @access  Private (Protected by JWT Auth Middleware, Rate limited)
 */
router.post("/phone/verify", authLimiter, authMiddleware, async (req, res, next) => {
    try {
        const { otp } = req.body;

        if (!otp || (typeof otp !== "string" && typeof otp !== "number")) {
            return res.status(400).json({
                success: false,
                error: "Please provide the verification code."
            });
        }

        const pending = await PendingPhoneVerification.findOne({ user: req.user.id });

        if (!pending || !pending.expiresAt || pending.expiresAt.getTime() < Date.now()) {
            return res.status(400).json({
                success: false,
                error: "Verification code has expired or verification request not found. Please start again."
            });
        }

        if (pending.attempts >= 5) {
            await PendingPhoneVerification.deleteOne({ _id: pending._id });
            return res.status(429).json({
                success: false,
                error: "Too many failed attempts. Please request a new code."
            });
        }

        const isMatch = verifyOtp(String(otp).trim(), pending.otpHash);
        if (!isMatch) {
            pending.attempts = (pending.attempts || 0) + 1;
            if (pending.attempts >= 5) {
                await PendingPhoneVerification.deleteOne({ _id: pending._id });
                return res.status(429).json({
                    success: false,
                    error: "Too many failed attempts. Please request a new code."
                });
            }
            await pending.save();
            const remaining = 5 - pending.attempts;
            return res.status(400).json({
                success: false,
                error: `Invalid verification code. ${remaining} attempt(s) remaining.`
            });
        }

        // Check if phone was verified by another user in the interim
        const conflict = await User.findOne({
            phone: pending.phone,
            phoneVerified: true,
            _id: { $ne: req.user.id }
        });

        if (conflict) {
            await PendingPhoneVerification.deleteOne({ _id: pending._id });
            return res.status(400).json({
                success: false,
                error: "This phone number is already verified by another account."
            });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: "User not found."
            });
        }

        user.phone = pending.phone;
        user.phoneVerified = true;
        await user.save();

        await PendingPhoneVerification.deleteOne({ _id: pending._id });

        return res.status(200).json({
            success: true,
            message: "Phone number verified successfully.",
            phone: user.phone,
            phoneVerified: true
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   DELETE /api/auth/phone
 * @desc    Remove phone number from user account after checking current password
 * @access  Private (Protected by JWT Auth Middleware, Rate limited)
 */
router.delete("/phone", authLimiter, authMiddleware, async (req, res, next) => {
    try {
        const { password } = req.body;

        if (!password || typeof password !== "string") {
            return res.status(400).json({
                success: false,
                error: "Current password is required to remove your phone number."
            });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: "User not found."
            });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                error: "Incorrect password."
            });
        }

        // Unset phone and set phoneVerified to false
        await User.updateOne(
            { _id: user._id },
            {
                $unset: { phone: 1 },
                $set: { phoneVerified: false }
            }
        );

        await PendingPhoneVerification.deleteMany({ user: user._id });

        return res.status(200).json({
            success: true,
            message: "Phone number removed successfully."
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/auth/login/phone/start
 * @desc    Request passwordless login SMS OTP (behind ENABLE_SMS_LOGIN)
 * @access  Public (Rate limited)
 */
router.post("/login/phone/start", authLimiter, async (req, res, next) => {
    try {
        if (!config.ENABLE_SMS_LOGIN) {
            return res.status(503).json({
                success: false,
                error: "SMS login is not enabled."
            });
        }

        const { phone } = req.body;
        if (!phone || typeof phone !== "string") {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid phone number."
            });
        }

        const genericResponse = {
            success: true,
            message: "If an account with this phone number exists and is verified, a login code has been sent via SMS."
        };

        const normalizedPhone = normalizePhone(phone, "IN");
        if (!normalizedPhone) {
            return res.status(200).json(genericResponse);
        }

        // Only sends a code if a verified user with that phone exists
        const user = await User.findOne({ phone: normalizedPhone, phoneVerified: true });
        if (!user) {
            return res.status(200).json(genericResponse);
        }

        // Check 60-second cooldown
        const existingPending = await PendingPhoneLogin.findOne({ phone: normalizedPhone });
        if (existingPending && existingPending.lastSentAt) {
            const elapsed = Math.floor((Date.now() - new Date(existingPending.lastSentAt).getTime()) / 1000);
            if (elapsed < 60) {
                return res.status(429).json({
                    success: false,
                    error: `Please wait ${60 - elapsed} seconds before requesting another code.`
                });
            }
        }

        const clientIp = getClientIp(req);
        // Apply abuse limits (per phone, per IP, and 10 per user per day)
        await checkSmsLimit({ phone: normalizedPhone, ip: clientIp, userId: user._id });

        const otp = generateOtp();
        const otpHash = hashOtp(otp);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        await PendingPhoneLogin.findOneAndUpdate(
            { phone: normalizedPhone },
            {
                $set: {
                    phone: normalizedPhone,
                    otpHash,
                    expiresAt,
                    attempts: 0,
                    lastSentAt: new Date(),
                    createdAt: new Date()
                }
            },
            { upsert: true, new: true }
        );

        await SmsLog.create({ phone: normalizedPhone, ip: clientIp, user: user._id });
        await sendSms(normalizedPhone, `Your FinNest login code is: ${otp}. Valid for 10 minutes.`);

        return res.status(200).json(genericResponse);
    } catch (err) {
        if (err.statusCode === 429) {
            return res.status(429).json({
                success: false,
                error: err.message
            });
        }
        next(err);
    }
});

/**
 * @route   POST /api/auth/login/phone/verify
 * @desc    Verify SMS OTP code for passwordless login and issue JWT
 * @access  Public (Rate limited)
 */
router.post("/login/phone/verify", authLimiter, async (req, res, next) => {
    try {
        if (!config.ENABLE_SMS_LOGIN) {
            return res.status(503).json({
                success: false,
                error: "SMS login is not enabled."
            });
        }

        const { phone, otp } = req.body;
        if (!phone || !otp) {
            return res.status(400).json({
                success: false,
                error: "Please provide both phone number and verification code."
            });
        }

        const normalizedPhone = normalizePhone(phone, "IN");
        if (!normalizedPhone) {
            return res.status(400).json({
                success: false,
                error: "Invalid verification code or login request expired."
            });
        }

        const pending = await PendingPhoneLogin.findOne({ phone: normalizedPhone });
        if (!pending || !pending.expiresAt || pending.expiresAt.getTime() < Date.now()) {
            return res.status(400).json({
                success: false,
                error: "Verification code has expired or login request not found. Please request a new code."
            });
        }

        if (pending.attempts >= 5) {
            await PendingPhoneLogin.deleteOne({ _id: pending._id });
            return res.status(429).json({
                success: false,
                error: "Too many failed attempts. Please request a new code."
            });
        }

        const isMatch = verifyOtp(String(otp).trim(), pending.otpHash);
        if (!isMatch) {
            pending.attempts = (pending.attempts || 0) + 1;
            if (pending.attempts >= 5) {
                await PendingPhoneLogin.deleteOne({ _id: pending._id });
                return res.status(429).json({
                    success: false,
                    error: "Too many failed attempts. Please request a new code."
                });
            }
            await pending.save();
            const remaining = 5 - pending.attempts;
            return res.status(400).json({
                success: false,
                error: `Invalid verification code. ${remaining} attempt(s) remaining.`
            });
        }

        const user = await User.findOne({ phone: normalizedPhone, phoneVerified: true });
        if (!user) {
            await PendingPhoneLogin.deleteOne({ _id: pending._id });
            return res.status(400).json({
                success: false,
                error: "No verified account associated with this phone number."
            });
        }

        await PendingPhoneLogin.deleteOne({ _id: pending._id });

        const token = generateToken(user);
        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                emailVerified: user.emailVerified,
                phoneVerified: user.phoneVerified
            }
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

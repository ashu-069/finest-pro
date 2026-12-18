const request = require("supertest");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const mockVerifyIdToken = jest.fn();
jest.mock("google-auth-library", () => ({
    OAuth2Client: jest.fn().mockImplementation(() => ({
        verifyIdToken: mockVerifyIdToken
    }))
}));

const app = require("../server");
const User = require("../models/User");

describe("Auth API - Registration and Login Tests", () => {

    describe("POST /api/auth/register (Deprecated Route)", () => {
        it("should return 410 Gone and cannot create accounts directly", async () => {
            const res = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Direct User",
                    email: "direct@example.com",
                    password: "password123"
                });

            expect(res.status).toBe(410);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toMatch(/deprecated/i);

            // Verify user was NOT created
            const user = await User.findOne({ email: "direct@example.com" });
            expect(user).toBeNull();
        });
    });

    describe("POST /api/auth/login", () => {

        beforeEach(async () => {
            // Pre-seed a registered user for login tests
            await createTestUser({
                name: "Jane Doe",
                email: "jane@example.com",
                password: "correctpassword123",
                phone: "+919876543299"
            });
        });

        it("should successfully log in with correct email and password", async () => {
            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "jane@example.com",
                    password: "correctpassword123"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user).toBeDefined();
            expect(res.body.user.email).toBe("jane@example.com");
            expect(res.body.user.name).toBe("Jane Doe");
        });

        it("should reject login with 401 when password is wrong", async () => {
            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "jane@example.com",
                    password: "wrongpassword123"
                });

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Invalid email or password");
            expect(res.body.token).toBeUndefined();
        });

        it("should reject login with 401 for an unregistered email", async () => {
            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "nonexistent@example.com",
                    password: "anyPassword123"
                });

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Invalid email or password");
        });

        it("should reject login with 400 when credentials are missing", async () => {
            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "jane@example.com"
                    // missing password
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("both email and password");
        });
    });

    describe("GET /api/auth/me - Protected Profile Access", () => {

        it("should return 401 Unauthorized when accessing without a token", async () => {
            const res = await request(app).get("/api/auth/me");

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Access denied");
        });

        it("should return user profile when accessed with a valid JWT token", async () => {
            const { token } = await createTestUser({
                name: "Alice Smith",
                email: "alice@example.com",
                phone: "+919876543298"
            });

            const res = await request(app)
                .get("/api/auth/me")
                .set("Authorization", `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user).toBeDefined();
            expect(res.body.user.email).toBe("alice@example.com");
            expect(res.body.user.name).toBe("Alice Smith");
        });
    });

    describe("PUT /api/auth/profile - Profile Updates", () => {
        it("should successfully update user profile name and password when currentPassword is provided", async () => {
            const { token } = await createTestUser({
                name: "Bob Jones",
                email: "bob@example.com",
                password: "initialpassword123",
                phone: "+919876543297"
            });

            const res = await request(app)
                .put("/api/auth/profile")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    name: "Bob Updated",
                    currentPassword: "initialpassword123",
                    password: "newstrongpassword123"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user.name).toBe("Bob Updated");

            // Verify login works with the updated password
            const loginRes = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "bob@example.com",
                    password: "newstrongpassword123"
                });

            expect(loginRes.status).toBe(200);
            expect(loginRes.body.success).toBe(true);
        });

        it("should reject profile update with 400 if currentPassword is missing when changing email or password", async () => {
            const { token } = await createTestUser({
                name: "Charlie Brown",
                email: "charlie@example.com",
                password: "charliepass123",
                phone: "+919876543296"
            });

            const res = await request(app)
                .put("/api/auth/profile")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    password: "newcharliepass123"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Current password is required");
        });

        it("should reject profile update with 400 if currentPassword is wrong", async () => {
            const { token } = await createTestUser({
                name: "David Miller",
                email: "david@example.com",
                password: "davidpass123",
                phone: "+919876543295"
            });

            const res = await request(app)
                .put("/api/auth/profile")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    currentPassword: "wrongpassword123",
                    password: "newdavidpass123"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Incorrect current password");
        });

        it("should reject profile update with 409 when email already belongs to another user", async () => {
            // Register User 1
            await createTestUser({
                name: "User One",
                email: "userone@example.com",
                password: "useronepass123",
                phone: "+919876543294"
            });

            // Register User 2
            const { token: token2 } = await createTestUser({
                name: "User Two",
                email: "usertwo@example.com",
                password: "usertwopass123",
                phone: "+919876543293"
            });

            // Attempt to update User 2 email to userone@example.com
            const res = await request(app)
                .put("/api/auth/profile")
                .set("Authorization", `Bearer ${token2}`)
                .send({
                    email: "userone@example.com",
                    currentPassword: "usertwopass123"
                });

            expect(res.status).toBe(409);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("already exists");
        });
    });

    describe("POST /api/auth/demo - Demo Account Login", () => {
        it("should seed demo data and return authenticated demo JWT token", async () => {
            const res = await request(app)
                .post("/api/auth/demo");

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user.email).toBe("demo@finnest.app");
            expect(res.body.user.name).toBe("Demo User");
        });
    });

    describe("POST /api/auth/google - Real Google ID Token Verification", () => {
        const originalClientId = process.env.GOOGLE_CLIENT_ID;

        beforeEach(() => {
            process.env.GOOGLE_CLIENT_ID = "mock-google-client-id-12345";
            mockVerifyIdToken.mockReset();
        });

        afterAll(() => {
            if (originalClientId !== undefined) {
                process.env.GOOGLE_CLIENT_ID = originalClientId;
            } else {
                delete process.env.GOOGLE_CLIENT_ID;
            }
        });

        it("should return 503 if GOOGLE_CLIENT_ID is not configured", async () => {
            delete process.env.GOOGLE_CLIENT_ID;

            const res = await request(app)
                .post("/api/auth/google")
                .send({ idToken: "some-token" });

            expect(res.status).toBe(503);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Google authentication is not configured");
        });

        it("should reject with 400 if idToken is missing from request body", async () => {
            const res = await request(app)
                .post("/api/auth/google")
                .send({});

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Google ID token is required");
        });

        it("should reject with 401 when Google ID token is invalid", async () => {
            mockVerifyIdToken.mockRejectedValueOnce(new Error("Token signature verification failed"));

            const res = await request(app)
                .post("/api/auth/google")
                .send({ idToken: "invalid-token" });

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toBe("Invalid Google ID token.");
        });

        it("should reject with 401 when Google email is not verified", async () => {
            mockVerifyIdToken.mockResolvedValueOnce({
                getPayload: () => ({
                    sub: "sub-unverified-123",
                    email: "unverified@example.com",
                    email_verified: false,
                    name: "Unverified User"
                })
            });

            const res = await request(app)
                .post("/api/auth/google")
                .send({ idToken: "valid-unverified-token" });

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toBe("Google email is not verified.");
        });

        it("should authenticate a valid token, create new user with googleId, and return JWT", async () => {
            mockVerifyIdToken.mockResolvedValueOnce({
                getPayload: () => ({
                    sub: "google-sub-99999",
                    email: "newgoogleuser@example.com",
                    email_verified: true,
                    name: "Google Verified User"
                })
            });

            const res = await request(app)
                .post("/api/auth/google")
                .send({ idToken: "valid-google-id-token" });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user).toBeDefined();
            expect(res.body.user.email).toBe("newgoogleuser@example.com");
            expect(res.body.user.name).toBe("Google Verified User");

            // Verify user in database
            const dbUser = await User.findOne({ email: "newgoogleuser@example.com" });
            expect(dbUser).not.toBeNull();
            expect(dbUser.googleId).toBe("google-sub-99999");
            expect(dbUser.password).toBeDefined();
            expect(dbUser.password.length).toBeGreaterThan(10);
        });

        it("should authenticate an existing user and link googleId if not yet present", async () => {
            await createTestUser({
                name: "Existing Person",
                email: "existing@example.com",
                phone: "+919876543292"
            });

            mockVerifyIdToken.mockResolvedValueOnce({
                getPayload: () => ({
                    sub: "google-sub-55555",
                    email: "existing@example.com",
                    email_verified: true,
                    name: "Existing Person"
                })
            });

            const res = await request(app)
                .post("/api/auth/google")
                .send({ idToken: "valid-existing-user-token" });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user.email).toBe("existing@example.com");

            const dbUser = await User.findOne({ email: "existing@example.com" });
            expect(dbUser.googleId).toBe("google-sub-55555");
        });
    });

    describe("Password Reset Flow Tests", () => {
        beforeEach(async () => {
            await createTestUser({
                name: "Reset User",
                email: "resetme@example.com",
                password: "oldpassword123",
                phone: "+919876543291"
            });
        });

        // (a) generic response for unknown email
        it("(a) should return generic 200 response for an unknown email without revealing existence", async () => {
            const res = await request(app)
                .post("/api/auth/forgot-password")
                .send({ email: "unknown-account@example.com" });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.message).toBe("If an account exists, a reset link has been sent");

            // Ensure no user was created or altered
            const unknown = await User.findOne({ email: "unknown-account@example.com" });
            expect(unknown).toBeNull();
        });

        it("should return the same generic 200 response for a registered email and save token hash", async () => {
            const res = await request(app)
                .post("/api/auth/forgot-password")
                .send({ email: "resetme@example.com" });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.message).toBe("If an account exists, a reset link has been sent");

            const dbUser = await User.findOne({ email: "resetme@example.com" });
            expect(dbUser).not.toBeNull();
            expect(dbUser.resetPasswordTokenHash).toBeDefined();
            expect(dbUser.resetPasswordExpires).toBeDefined();
            expect(new Date(dbUser.resetPasswordExpires).getTime()).toBeGreaterThan(Date.now());

            // Ensure toJSON does not expose token fields
            const jsonUser = dbUser.toJSON();
            expect(jsonUser.resetPasswordTokenHash).toBeUndefined();
            expect(jsonUser.resetPasswordExpires).toBeUndefined();
            expect(jsonUser.password).toBeUndefined();
        });

        // (b) valid token resets password and can log in with the new one
        it("(b) should allow valid token to reset password and user can log in with new password", async () => {
            const rawToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

            await User.findOneAndUpdate(
                { email: "resetme@example.com" },
                {
                    resetPasswordTokenHash: tokenHash,
                    resetPasswordExpires: Date.now() + 15 * 60 * 1000
                }
            );

            const res = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    token: rawToken,
                    password: "NewStrongPassword1"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.message).toContain("successful");

            // Verify the user can log in with the new password
            const loginRes = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "resetme@example.com",
                    password: "NewStrongPassword1"
                });

            expect(loginRes.status).toBe(200);
            expect(loginRes.body.success).toBe(true);
            expect(loginRes.body.token).toBeDefined();

            // Verify the old password no longer works
            const oldLoginRes = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "resetme@example.com",
                    password: "oldpassword123"
                });

            expect(oldLoginRes.status).toBe(401);
            expect(oldLoginRes.body.success).toBe(false);
        });

        // (c) token cannot be reused
        it("(c) should ensure reset token is single-use and cannot be reused", async () => {
            const rawToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

            await User.findOneAndUpdate(
                { email: "resetme@example.com" },
                {
                    resetPasswordTokenHash: tokenHash,
                    resetPasswordExpires: Date.now() + 15 * 60 * 1000
                }
            );

            // First use - should succeed
            const firstRes = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    token: rawToken,
                    password: "FirstNewPass1"
                });

            expect(firstRes.status).toBe(200);
            expect(firstRes.body.success).toBe(true);

            // Second use with the exact same token - must fail
            const secondRes = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    token: rawToken,
                    password: "SecondNewPass2"
                });

            expect(secondRes.status).toBe(400);
            expect(secondRes.body.success).toBe(false);
            expect(secondRes.body.error).toMatch(/invalid or expired/i);
        });

        // (d) expired token is rejected
        it("(d) should reject expired reset tokens", async () => {
            const rawToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

            // Token expired 5 minutes ago
            await User.findOneAndUpdate(
                { email: "resetme@example.com" },
                {
                    resetPasswordTokenHash: tokenHash,
                    resetPasswordExpires: Date.now() - 5 * 60 * 1000
                }
            );

            const res = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    token: rawToken,
                    password: "ValidNewPassword1"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toMatch(/invalid or expired/i);
        });

        // (e) weak password is rejected
        it("(e) should reject weak passwords during password reset", async () => {
            const rawToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

            await User.findOneAndUpdate(
                { email: "resetme@example.com" },
                {
                    resetPasswordTokenHash: tokenHash,
                    resetPasswordExpires: Date.now() + 15 * 60 * 1000
                }
            );

            // Password shorter than 8 chars
            const resShort = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    token: rawToken,
                    password: "Pass1"
                });

            expect(resShort.status).toBe(400);
            expect(resShort.body.success).toBe(false);
            expect(resShort.body.error).toContain("at least 8 characters");

            // Password with no letters
            const resNoLetters = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    token: rawToken,
                    password: "12345678"
                });

            expect(resNoLetters.status).toBe(400);
            expect(resNoLetters.body.success).toBe(false);
            expect(resNoLetters.body.error).toContain("at least one letter");

            // Password with no numbers
            const resNoNumbers = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    token: rawToken,
                    password: "PasswordOnly"
                });

            expect(resNoNumbers.status).toBe(400);
            expect(resNoNumbers.body.success).toBe(false);
            expect(resNoNumbers.body.error).toContain("one number");
        });
    });

    describe("Rate Limiting Tests", () => {
        it("should return 429 when rate limit of 10 requests per 15 minutes is exceeded on auth route", async () => {
            // Send 10 requests with test rate limit header
            for (let i = 0; i < 10; i++) {
                await request(app)
                    .post("/api/auth/login")
                    .set("x-test-rate-limit", "true")
                    .send({ email: "ratelimit@example.com", password: "wrongpassword123" });
            }

            // 11th request should be blocked with 429
            const blockedRes = await request(app)
                .post("/api/auth/login")
                .set("x-test-rate-limit", "true")
                .send({ email: "ratelimit@example.com", password: "wrongpassword123" });

            expect(blockedRes.status).toBe(429);
            expect(blockedRes.body.success).toBe(false);
            expect(blockedRes.body.error).toContain("Too many");
        });
    });

    describe("Zod Validation Middleware Tests", () => {
        let validToken;
        beforeEach(async () => {
            const vUser = await createTestUser({
                name: "Validation Tester",
                email: "valtester@example.com",
                phone: "+919876543290"
            });
            validToken = vUser.token;
        });

        it("should reject transaction with amount having more than 2 decimal places with 400", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${validToken}`)
                .send({
                    title: "Coffee",
                    category: "food",
                    type: "expense",
                    amount: 12.345
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("at most 2 decimal places");
        });

        it("should reject transaction with invalid calendar date with 400", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${validToken}`)
                .send({
                    title: "Leap year test",
                    category: "food",
                    type: "expense",
                    amount: 25.50,
                    date: "2026-02-31" // Not a real calendar date
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("calendar date");
        });

        it("should reject transaction with empty or whitespace-only title with 400", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${validToken}`)
                .send({
                    title: "    ",
                    category: "food",
                    type: "expense",
                    amount: 100
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Title cannot be empty");
        });

        it("should reject budget limit with more than 2 decimal places with 400", async () => {
            const res = await request(app)
                .post("/api/budgets")
                .set("Authorization", `Bearer ${validToken}`)
                .send({
                    category: "food",
                    limit: 15000.999
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("2 decimal places");
        });

        it("should reject savings goal with target having more than 2 decimal places with 400", async () => {
            const res = await request(app)
                .post("/api/savings-goal")
                .set("Authorization", `Bearer ${validToken}`)
                .send({
                    title: "Car Fund",
                    target: 50000.555
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("2 decimal places");
        });
    });
});

const request = require("supertest");
const bcrypt = require("bcryptjs");
const app = require("../server");
const User = require("../models/User");

describe("Auth API - Registration and Login Tests", () => {

    describe("POST /api/auth/register", () => {

        it("should successfully register a new user and return a JWT token", async () => {
            const userData = {
                name: "Ashutosh Sharma",
                email: "ashutosh@example.com",
                password: "password123"
            };

            const res = await request(app)
                .post("/api/auth/register")
                .send(userData);

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user).toBeDefined();
            expect(res.body.user.name).toBe("Ashutosh Sharma");
            expect(res.body.user.email).toBe("ashutosh@example.com");
            expect(res.body.user.password).toBeUndefined();

            // Verify password was securely hashed with bcrypt in the database
            const dbUser = await User.findOne({ email: "ashutosh@example.com" });
            expect(dbUser).not.toBeNull();
            expect(dbUser.password).not.toBe("password123");
            const isMatch = await bcrypt.compare("password123", dbUser.password);
            expect(isMatch).toBe(true);
        });

        it("should fail registration with 400 if required fields are missing", async () => {
            const res = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Ashutosh",
                    email: "" // missing email and password
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("required");
        });

        it("should fail registration with 400 for an invalid email format", async () => {
            const res = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Ashutosh",
                    email: "not-an-email",
                    password: "password123"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("valid email");
        });

        it("should fail registration with 400 for password shorter than 4 characters", async () => {
            const res = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Ashutosh",
                    email: "ashutosh@example.com",
                    password: "12"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("at least 4 characters");
        });

        it("should fail registration with 400 when registering with an existing email", async () => {
            // First registration
            await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Ashutosh",
                    email: "duplicate@example.com",
                    password: "password123"
                });

            // Second registration with the same email
            const res = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Another User",
                    email: "duplicate@example.com",
                    password: "newpassword123"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("already exists");
        });
    });

    describe("POST /api/auth/login", () => {

        beforeEach(async () => {
            // Pre-seed a registered user for login tests
            await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Jane Doe",
                    email: "jane@example.com",
                    password: "correctpassword"
                });
        });

        it("should successfully log in with correct email and password", async () => {
            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "jane@example.com",
                    password: "correctpassword"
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
                    password: "anyPassword"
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
            const regRes = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Alice Smith",
                    email: "alice@example.com",
                    password: "secretpassword"
                });

            const token = regRes.body.token;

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
        it("should successfully update user profile name and password", async () => {
            const regRes = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Bob Jones",
                    email: "bob@example.com",
                    password: "initialpassword"
                });

            const token = regRes.body.token;

            const res = await request(app)
                .put("/api/auth/profile")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    name: "Bob Updated",
                    password: "newstrongpassword"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user.name).toBe("Bob Updated");

            // Verify login works with the updated password
            const loginRes = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "bob@example.com",
                    password: "newstrongpassword"
                });

            expect(loginRes.status).toBe(200);
            expect(loginRes.body.success).toBe(true);
        });
    });

    describe("POST /api/auth/demo - Demo Account Login", () => {
        it("should seed demo data and return authenticated demo JWT token", async () => {
            const res = await request(app)
                .post("/api/auth/demo");

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user.email).toBe("ashutosh@finnest.com");
        });
    });

    describe("POST /api/auth/google - Simulated OAuth", () => {
        it("should authenticate or register a google user", async () => {
            const res = await request(app)
                .post("/api/auth/google")
                .send({
                    name: "Google Account User",
                    email: "guser@gmail.com"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user.email).toBe("guser@gmail.com");
        });
    });

    describe("Password Reset Endpoints", () => {
        beforeEach(async () => {
            await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Reset User",
                    email: "resetme@example.com",
                    password: "oldpassword123"
                });
        });

        it("POST /api/auth/check-email should verify registered email existence", async () => {
            const res = await request(app)
                .post("/api/auth/check-email")
                .send({ email: "resetme@example.com" });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.exists).toBe(true);
        });

        it("POST /api/auth/check-email should return 404 for unknown email", async () => {
            const res = await request(app)
                .post("/api/auth/check-email")
                .send({ email: "unknown@example.com" });

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
        });

        it("POST /api/auth/reset-password should update password and allow login", async () => {
            const res = await request(app)
                .post("/api/auth/reset-password")
                .send({
                    email: "resetme@example.com",
                    password: "brandnewpassword456"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);

            // Test login with the newly set password
            const loginRes = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "resetme@example.com",
                    password: "brandnewpassword456"
                });

            expect(loginRes.status).toBe(200);
            expect(loginRes.body.success).toBe(true);
        });
    });
});

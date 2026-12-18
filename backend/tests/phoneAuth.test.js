const request = require("supertest");
const bcrypt = require("bcryptjs");

const mockSendSms = jest.fn().mockResolvedValue({ success: true, provider: "mock", sid: "SM_mock" });
jest.mock("../utils/sms", () => mockSendSms);

const app = require("../server");
const User = require("../models/User");
const PendingPhoneVerification = require("../models/PendingPhoneVerification");
const PendingPhoneLogin = require("../models/PendingPhoneLogin");
const SmsLog = require("../models/SmsLog");
const config = require("../config/env");

describe("Phone Authentication & Management API", () => {
    beforeEach(async () => {
        mockSendSms.mockClear();
        config.ENABLE_SMS_LOGIN = true;
    });

    describe("POST /api/auth/login - Email or Verified Phone Login", () => {
        it("should log in successfully with a verified phone number using identifier (+91 format)", async () => {
            const { user } = await global.createTestUser({
                name: "Phone User",
                email: "phoneuser@example.com",
                phone: "+919876543210",
                password: "Password123!",
                phoneVerified: true
            });

            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    identifier: "+919876543210",
                    password: "Password123!"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user.phone).toBe("+919876543210");
            expect(res.body.user.phoneVerified).toBe(true);
        });

        it("should log in successfully with a verified phone number without +91 prefix (10 digits)", async () => {
            await global.createTestUser({
                name: "National Phone User",
                email: "natphone@example.com",
                phone: "+919876543211",
                password: "Password123!",
                phoneVerified: true
            });

            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    identifier: "9876543211",
                    password: "Password123!"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user.email).toBe("natphone@example.com");
        });

        it("should log in successfully with phone passed in legacy 'email' field for backward compatibility", async () => {
            await global.createTestUser({
                name: "Legacy User",
                email: "legacy@example.com",
                phone: "+919876543212",
                password: "Password123!",
                phoneVerified: true
            });

            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "+919876543212",
                    password: "Password123!"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
        });

        it("should log in successfully with email passed in 'identifier' field", async () => {
            await global.createTestUser({
                name: "Email User",
                email: "identifier.email@example.com",
                password: "Password123!"
            });

            const res = await request(app)
                .post("/api/auth/login")
                .send({
                    identifier: "identifier.email@example.com",
                    password: "Password123!"
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
        });

        it("should return the identical generic 401 error for an unverified phone, unknown identifier, and wrong password", async () => {
            // User with unverified phone
            await global.createTestUser({
                name: "Unverified User",
                email: "unverified@example.com",
                phone: "+919876543213",
                password: "Password123!",
                phoneVerified: false
            });

            // 1. Unverified phone
            const resUnverified = await request(app)
                .post("/api/auth/login")
                .send({
                    identifier: "+919876543213",
                    password: "Password123!"
                });

            // 2. Unknown identifier (phone or email)
            const resUnknown = await request(app)
                .post("/api/auth/login")
                .send({
                    identifier: "+919876599999",
                    password: "Password123!"
                });

            // 3. Wrong password
            const resWrongPass = await request(app)
                .post("/api/auth/login")
                .send({
                    identifier: "unverified@example.com",
                    password: "WrongPassword123!"
                });

            // All must return 401
            expect(resUnverified.status).toBe(401);
            expect(resUnknown.status).toBe(401);
            expect(resWrongPass.status).toBe(401);

            // All must have identical error message
            const expectedError = "Invalid email or password. Please try again.";
            expect(resUnverified.body.error).toBe(expectedError);
            expect(resUnknown.body.error).toBe(expectedError);
            expect(resWrongPass.body.error).toBe(expectedError);
        });
    });

    describe("Settings Phone Management: POST /api/auth/phone/start", () => {
        it("should require authentication to initiate phone verification", async () => {
            const res = await request(app)
                .post("/api/auth/phone/start")
                .send({ phone: "+919876543220" });

            expect(res.status).toBe(401);
        });

        it("should successfully send an SMS code and save PendingPhoneVerification record", async () => {
            const { token, user } = await global.createTestUser({
                email: "phonesettings@example.com"
            });

            const res = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543220" });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(mockSendSms).toHaveBeenCalledTimes(1);

            const pending = await PendingPhoneVerification.findOne({ user: user._id });
            expect(pending).not.toBeNull();
            expect(pending.phone).toBe("+919876543220");
            expect(pending.otpHash).toBeDefined();
            expect(pending.attempts).toBe(0);
        });

        it("should leak nothing and send no SMS if another user already has the number verified", async () => {
            // User A with verified phone
            await global.createTestUser({
                email: "usera@example.com",
                phone: "+919876543225",
                phoneVerified: true
            });

            // User B trying to add the same phone
            const { token, user: userB } = await global.createTestUser({
                email: "userb@example.com"
            });

            const res = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543225" });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(mockSendSms).not.toHaveBeenCalled();

            const pending = await PendingPhoneVerification.findOne({ user: userB._id });
            expect(pending).toBeNull();
        });

        it("should reject invalid phone numbers with 400", async () => {
            const { token } = await global.createTestUser();

            const res = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "not-a-phone" });

            expect(res.status).toBe(400);
            expect(res.body.error).toContain("valid phone number");
        });

        it("should enforce a 60-second cooldown on consecutive sends", async () => {
            const { token } = await global.createTestUser();

            // First send
            const res1 = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543221" });
            expect(res1.status).toBe(200);

            // Immediate second send
            const res2 = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543221" });
            expect(res2.status).toBe(429);
            expect(res2.body.error).toContain("seconds before requesting another code");
        });
    });

    describe("Settings Phone Management: POST /api/auth/phone/verify", () => {
        it("should verify phone successfully with correct code and update user profile", async () => {
            const { token, user } = await global.createTestUser({
                email: "verifyuser@example.com",
                phoneVerified: false
            });

            // Start verification to dispatch code
            await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543230" });

            const pending = await PendingPhoneVerification.findOne({ user: user._id });
            expect(pending).not.toBeNull();

            // Extract the sent code from mockSendSms
            const smsCall = mockSendSms.mock.calls[0];
            const codeMatch = smsCall[1].match(/\b\d{6}\b/);
            const validOtp = codeMatch[0];

            // Verify
            const res = await request(app)
                .post("/api/auth/phone/verify")
                .set("Authorization", `Bearer ${token}`)
                .send({ otp: validOtp });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.phone).toBe("+919876543230");
            expect(res.body.phoneVerified).toBe(true);

            // Confirm user document in DB is updated
            const updatedUser = await User.findById(user._id);
            expect(updatedUser.phone).toBe("+919876543230");
            expect(updatedUser.phoneVerified).toBe(true);

            // Pending record is removed
            const remainingPending = await PendingPhoneVerification.findOne({ user: user._id });
            expect(remainingPending).toBeNull();
        });

        it("should reject wrong code and enforce 5 attempts maximum", async () => {
            const { token, user } = await global.createTestUser();

            await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543231" });

            // 4 invalid attempts
            for (let i = 1; i <= 4; i++) {
                const res = await request(app)
                    .post("/api/auth/phone/verify")
                    .set("Authorization", `Bearer ${token}`)
                    .send({ otp: "000000" });

                expect(res.status).toBe(400);
                expect(res.body.error).toContain(`${5 - i} attempt(s) remaining`);
            }

            // 5th invalid attempt -> 429 and record deleted
            const res5 = await request(app)
                .post("/api/auth/phone/verify")
                .set("Authorization", `Bearer ${token}`)
                .send({ otp: "000000" });

            expect(res5.status).toBe(429);
            expect(res5.body.error).toContain("Too many failed attempts");

            const pending = await PendingPhoneVerification.findOne({ user: user._id });
            expect(pending).toBeNull();
        });
    });

    describe("Settings Phone Management: DELETE /api/auth/phone", () => {
        it("should require correct password to delete phone number", async () => {
            const { token, user } = await global.createTestUser({
                phone: "+919876543240",
                phoneVerified: true,
                password: "CorrectPassword123!"
            });

            // Wrong password
            const resWrong = await request(app)
                .delete("/api/auth/phone")
                .set("Authorization", `Bearer ${token}`)
                .send({ password: "WrongPassword!" });

            expect(resWrong.status).toBe(401);
            expect(resWrong.body.error).toContain("Incorrect password");

            // Correct password
            const resCorrect = await request(app)
                .delete("/api/auth/phone")
                .set("Authorization", `Bearer ${token}`)
                .send({ password: "CorrectPassword123!" });

            expect(resCorrect.status).toBe(200);
            expect(resCorrect.body.success).toBe(true);

            // Verify user in DB has phone unset
            const updatedUser = await User.findById(user._id);
            expect(updatedUser.phone).toBeUndefined();
            expect(updatedUser.phoneVerified).toBe(false);
        });
    });

    describe("Passwordless SMS Login: POST /api/auth/login/phone/start & /verify", () => {
        it("should send login SMS code only for verified phone numbers and return identical generic message", async () => {
            await global.createTestUser({
                name: "SMS Login User",
                email: "smslogin@example.com",
                phone: "+919876543250",
                phoneVerified: true
            });

            // 1. Verified user
            const resVerified = await request(app)
                .post("/api/auth/login/phone/start")
                .send({ phone: "+919876543250" });

            expect(resVerified.status).toBe(200);
            expect(resVerified.body.success).toBe(true);
            expect(mockSendSms).toHaveBeenCalledTimes(1);

            // 2. Unverified user
            await global.createTestUser({
                email: "unverifiedlogin@example.com",
                phone: "+919876543251",
                phoneVerified: false
            });
            mockSendSms.mockClear();

            const resUnverified = await request(app)
                .post("/api/auth/login/phone/start")
                .send({ phone: "+919876543251" });

            expect(resUnverified.status).toBe(200);
            expect(resUnverified.body.success).toBe(true);
            expect(resUnverified.body.message).toBe(resVerified.body.message);
            expect(mockSendSms).not.toHaveBeenCalled();

            // 3. Unknown phone
            const resUnknown = await request(app)
                .post("/api/auth/login/phone/start")
                .send({ phone: "+919999999999" });

            expect(resUnknown.status).toBe(200);
            expect(resUnknown.body.message).toBe(resVerified.body.message);
            expect(mockSendSms).not.toHaveBeenCalled();
        });

        it("should verify SMS OTP and return JWT token and user info on passwordless login", async () => {
            await global.createTestUser({
                name: "SMS Verified User",
                email: "smsverified@example.com",
                phone: "+919876543260",
                phoneVerified: true
            });

            // Start login
            await request(app)
                .post("/api/auth/login/phone/start")
                .send({ phone: "+919876543260" });

            const smsCall = mockSendSms.mock.calls[0];
            const validOtp = smsCall[1].match(/\b\d{6}\b/)[0];

            // Verify login code
            const res = await request(app)
                .post("/api/auth/login/phone/verify")
                .send({
                    phone: "+919876543260",
                    otp: validOtp
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.token).toBeDefined();
            expect(res.body.user.phone).toBe("+919876543260");
            expect(res.body.user.email).toBe("smsverified@example.com");

            // Pending record is removed
            const pending = await PendingPhoneLogin.findOne({ phone: "+919876543260" });
            expect(pending).toBeNull();
        });

        it("should return 503 when ENABLE_SMS_LOGIN is false", async () => {
            config.ENABLE_SMS_LOGIN = false;

            const resStart = await request(app)
                .post("/api/auth/login/phone/start")
                .send({ phone: "+919876543260" });
            expect(resStart.status).toBe(503);
            expect(resStart.body.error).toContain("SMS login is not enabled");

            const resVerify = await request(app)
                .post("/api/auth/login/phone/verify")
                .send({ phone: "+919876543260", otp: "123456" });
            expect(resVerify.status).toBe(503);
            expect(resVerify.body.error).toContain("SMS login is not enabled");
        });
    });

    describe("SMS Abuse Limits (Phone, IP, User limits returning 429)", () => {
        it("should return 429 when phone limit (3 SMS per hour) is reached", async () => {
            const { token } = await global.createTestUser();
            const testPhone = "+919876543270";

            // Seed 3 logs in the past 10 minutes
            await SmsLog.create({ phone: testPhone, ip: "127.0.0.1", createdAt: new Date() });
            await SmsLog.create({ phone: testPhone, ip: "127.0.0.1", createdAt: new Date() });
            await SmsLog.create({ phone: testPhone, ip: "127.0.0.1", createdAt: new Date() });

            const res = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: testPhone });

            expect(res.status).toBe(429);
            expect(res.body.error).toContain("Too many SMS requests for this phone number");
        });

        it("should return 429 when IP limit (5 SMS per hour) is reached", async () => {
            const { token } = await global.createTestUser();

            // Seed 5 logs for IP in the past 10 minutes
            for (let i = 1; i <= 5; i++) {
                await SmsLog.create({ phone: `+91987654328${i}`, ip: "127.0.0.1", createdAt: new Date() });
            }

            const res = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543299" });

            expect(res.status).toBe(429);
            expect(res.body.error).toContain("Too many SMS requests from this IP address");
        });

        it("should return 429 when daily user limit (10 SMS per day) is reached", async () => {
            const { token, user } = await global.createTestUser();

            // Seed 10 logs for this user with different phones and IPs
            for (let i = 1; i <= 10; i++) {
                await SmsLog.create({
                    phone: `+9198765430${i >= 10 ? i : "0" + i}`,
                    ip: `192.168.1.${i}`,
                    user: user._id,
                    createdAt: new Date()
                });
            }

            const res = await request(app)
                .post("/api/auth/phone/start")
                .set("Authorization", `Bearer ${token}`)
                .send({ phone: "+919876543399" });

            expect(res.status).toBe(429);
            expect(res.body.error).toContain("Daily SMS limit reached for your account");
        });
    });
});

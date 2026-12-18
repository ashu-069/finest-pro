const request = require("supertest");
const bcrypt = require("bcryptjs");

const mockSendOtpEmail = jest.fn().mockResolvedValue({ messageId: "mock-email-id" });
jest.mock("../utils/sendEmail", () => {
    const actual = jest.requireActual("../utils/sendEmail");
    return {
        ...actual,
        sendEmail: jest.fn().mockResolvedValue({ messageId: "mock-email-id" }),
        sendOtpEmail: mockSendOtpEmail
    };
});

const mockSendSms = jest.fn().mockResolvedValue({ success: true, provider: "mock", sid: "SM_mock" });
jest.mock("../utils/sms", () => mockSendSms);

const app = require("../server");
const User = require("../models/User");
const PendingSignup = require("../models/PendingSignup");
const SmsLog = require("../models/SmsLog");
const { verifyOtp } = require("../utils/otp");
const config = require("../config/env");

describe("Two-Step Verified Registration API (Email OTP -> Phone OTP)", () => {
    beforeEach(async () => {
        mockSendOtpEmail.mockClear();
        mockSendSms.mockClear();
        config.REQUIRE_PHONE_AT_SIGNUP = true;
    });

    const validPayload = {
        name: "Verified User",
        email: "verified@example.com",
        phone: "+919876543210",
        password: "SecurePassword123!"
    };

    // 1. start creates a pending record and no User
    it("1. start creates a pending record and no User", async () => {
        const res = await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.message).toContain("verification code has been sent to your email");

        // Verify PendingSignup record exists with pre-hashed password
        const pending = await PendingSignup.findOne({ email: "verified@example.com" });
        expect(pending).not.toBeNull();
        expect(pending.name).toBe("Verified User");
        expect(pending.phone).toBe("+919876543210");
        expect(pending.emailOtpHash).toBeDefined();
        expect(pending.passwordHash).not.toBe(validPayload.password);
        expect(await bcrypt.compare(validPayload.password, pending.passwordHash)).toBe(true);

        // Verify NO User was created
        const user = await User.findOne({ email: "verified@example.com" });
        expect(user).toBeNull();
    });

    // 2. email code is emailed and no SMS is sent before email verification
    it("2. email code is emailed and no SMS is sent before email verification", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        expect(mockSendOtpEmail).toHaveBeenCalledTimes(1);
        expect(mockSendOtpEmail).toHaveBeenCalledWith(
            "verified@example.com",
            expect.stringMatching(/^\d{6}$/)
        );

        // Crucial: No SMS sent yet!
        expect(mockSendSms).not.toHaveBeenCalled();
    });

    // 3. wrong email code increments attempts and 5 failures invalidate the signup
    it("3. wrong email code increments attempts and 5 failures invalidate the signup", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        // Attempt 1 to 4 with incorrect codes
        for (let i = 1; i <= 4; i++) {
            const failRes = await request(app)
                .post("/api/auth/register/verify-email")
                .send({ email: "verified@example.com", otp: "000000" });

            expect(failRes.status).toBe(400);
            expect(failRes.body.success).toBe(false);
            expect(failRes.body.error).toContain(`${5 - i} attempt(s) remaining`);

            const pending = await PendingSignup.findOne({ email: "verified@example.com" });
            expect(pending.emailAttempts).toBe(i);
        }

        // Attempt 5 with wrong code must delete pending record and return 429
        const finalFailRes = await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: "verified@example.com", otp: "000000" });

        expect(finalFailRes.status).toBe(429);
        expect(finalFailRes.body.success).toBe(false);
        expect(finalFailRes.body.error).toMatch(/too many failed attempts/i);

        const deletedPending = await PendingSignup.findOne({ email: "verified@example.com" });
        expect(deletedPending).toBeNull();
    });

    // 4. correct email code triggers exactly one SMS
    it("4. correct email code triggers exactly one SMS", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];

        const verifyEmailRes = await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: "verified@example.com", otp: emailOtpSent });

        expect(verifyEmailRes.status).toBe(200);
        expect(verifyEmailRes.body.success).toBe(true);
        expect(verifyEmailRes.body.next).toBe("phone");

        // Verify exactly one SMS was sent
        expect(mockSendSms).toHaveBeenCalledTimes(1);
        expect(mockSendSms).toHaveBeenCalledWith(
            "+919876543210",
            expect.stringContaining("verification code is:")
        );

        const pending = await PendingSignup.findOne({ email: "verified@example.com" });
        expect(pending.emailVerified).toBe(true);
        expect(pending.phoneOtpHash).toBeDefined();
        expect(pending.smsSendCount).toBe(1);
    });

    // 5. wrong/expired phone code is rejected
    it("5. wrong/expired phone code is rejected", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];
        await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: "verified@example.com", otp: emailOtpSent });

        // Wrong phone code
        const wrongRes = await request(app)
            .post("/api/auth/register/verify-phone")
            .send({ email: "verified@example.com", otp: "000000" });

        expect(wrongRes.status).toBe(400);
        expect(wrongRes.body.success).toBe(false);
        expect(wrongRes.body.error).toContain("Invalid verification code");

        // Expired phone code
        await PendingSignup.findOneAndUpdate(
            { email: "verified@example.com" },
            { phoneOtpExpiresAt: new Date(Date.now() - 1000) }
        );

        const expiredRes = await request(app)
            .post("/api/auth/register/verify-phone")
            .send({ email: "verified@example.com", otp: "123456" });

        expect(expiredRes.status).toBe(400);
        expect(expiredRes.body.error).toMatch(/expired/i);
    });

    // 6. correct phone code creates the User and returns a token
    it("6. correct phone code creates the User and returns a token", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];
        await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: "verified@example.com", otp: emailOtpSent });

        // Extract phone OTP from mock sendSms message string
        const smsCallMessage = mockSendSms.mock.calls[0][1];
        const phoneOtpMatch = smsCallMessage.match(/\b\d{6}\b/);
        expect(phoneOtpMatch).not.toBeNull();
        const phoneOtp = phoneOtpMatch[0];

        const verifyPhoneRes = await request(app)
            .post("/api/auth/register/verify-phone")
            .send({ email: "verified@example.com", otp: phoneOtp });

        expect(verifyPhoneRes.status).toBe(201);
        expect(verifyPhoneRes.body.success).toBe(true);
        expect(verifyPhoneRes.body.token).toBeDefined();
        expect(verifyPhoneRes.body.user).toBeDefined();
        expect(verifyPhoneRes.body.user.email).toBe("verified@example.com");
        expect(verifyPhoneRes.body.user.phone).toBe("+919876543210");
        expect(verifyPhoneRes.body.user.emailVerified).toBe(true);
        expect(verifyPhoneRes.body.user.phoneVerified).toBe(true);

        // Verify PendingSignup is deleted
        const pending = await PendingSignup.findOne({ email: "verified@example.com" });
        expect(pending).toBeNull();

        // Verify User exists in database and password can be compared
        const user = await User.findOne({ email: "verified@example.com" });
        expect(user).not.toBeNull();
        expect(await user.comparePassword(validPayload.password)).toBe(true);
    });

    // 7. verify-phone is rejected before the email is verified
    it("7. verify-phone is rejected before the email is verified", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const res = await request(app)
            .post("/api/auth/register/verify-phone")
            .send({ email: "verified@example.com", otp: "123456" });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error).toMatch(/expired|must be verified/i);
    });

    // 8. an already-registered email or phone gets the generic response with no email/SMS
    it("8. an already-registered email or phone gets the generic response with no email/SMS", async () => {
        // Pre-create user with same email
        await createTestUser({
            name: "Existing Person",
            email: "existing@example.com",
            phone: "+919876543299"
        });

        mockSendOtpEmail.mockClear();
        mockSendSms.mockClear();

        // Attempt signup with duplicate email
        const resDupEmail = await request(app)
            .post("/api/auth/register/start")
            .send({
                name: "Another Person",
                email: "existing@example.com",
                phone: "+919123456789",
                password: "Password123!"
            });

        expect(resDupEmail.status).toBe(200);
        expect(resDupEmail.body.success).toBe(true);
        expect(resDupEmail.body.message).toContain("If these details can be registered");
        expect(mockSendOtpEmail).not.toHaveBeenCalled();
        expect(mockSendSms).not.toHaveBeenCalled();

        // Attempt signup with duplicate phone
        const resDupPhone = await request(app)
            .post("/api/auth/register/start")
            .send({
                name: "Another Person 2",
                email: "brandnew@example.com",
                phone: "+919876543299", // Existing phone
                password: "Password123!"
            });

        expect(resDupPhone.status).toBe(200);
        expect(resDupPhone.body.success).toBe(true);
        expect(resDupPhone.body.message).toContain("If these details can be registered");
        expect(mockSendOtpEmail).not.toHaveBeenCalled();
        expect(mockSendSms).not.toHaveBeenCalled();
    });

    // 9. resend cooldown returns 429
    it("9. resend cooldown returns 429 when requested too soon", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        // Immediate resend should be blocked by 60s cooldown
        const resendRes = await request(app)
            .post("/api/auth/register/resend")
            .send({ email: "verified@example.com", channel: "email" });

        expect(resendRes.status).toBe(429);
        expect(resendRes.body.success).toBe(false);
        expect(resendRes.body.error).toMatch(/Please wait \d+ seconds/i);
    });

    // 10. SMS rate limits return 429
    it("10. SMS rate limits return 429 when max SMS per signup or phone is reached", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];
        // 1st SMS
        await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: "verified@example.com", otp: emailOtpSent });

        expect(mockSendSms).toHaveBeenCalledTimes(1);

        // Fast-forward cooldown for testing resend
        await PendingSignup.findOneAndUpdate(
            { email: "verified@example.com" },
            { phoneLastSentAt: new Date(Date.now() - 70000) }
        );

        // 2nd SMS via resend
        await request(app)
            .post("/api/auth/register/resend")
            .send({ email: "verified@example.com", channel: "phone" });
        expect(mockSendSms).toHaveBeenCalledTimes(2);

        // Fast-forward cooldown again
        await PendingSignup.findOneAndUpdate(
            { email: "verified@example.com" },
            { phoneLastSentAt: new Date(Date.now() - 70000) }
        );

        // 3rd SMS via resend
        await request(app)
            .post("/api/auth/register/resend")
            .send({ email: "verified@example.com", channel: "phone" });
        expect(mockSendSms).toHaveBeenCalledTimes(3);

        // Fast-forward cooldown again
        await PendingSignup.findOneAndUpdate(
            { email: "verified@example.com" },
            { phoneLastSentAt: new Date(Date.now() - 70000) }
        );

        // 4th SMS should trigger 429 (exceeded max 3 per signup)
        const limitRes = await request(app)
            .post("/api/auth/register/resend")
            .send({ email: "verified@example.com", channel: "phone" });

        expect(limitRes.status).toBe(429);
        expect(limitRes.body.success).toBe(false);
        expect(limitRes.body.error).toMatch(/limit/i);
    });

    // 11. the old register route can't create accounts
    it("11. the old register route can't create accounts", async () => {
        const res = await request(app)
            .post("/api/auth/register")
            .send(validPayload);

        expect(res.status).toBe(410);
        expect(res.body.success).toBe(false);
        expect(res.body.error).toMatch(/deprecated/i);

        const user = await User.findOne({ email: validPayload.email });
        expect(user).toBeNull();
    });

    // Phone not required flow test
    it("creates account immediately upon email verification when REQUIRE_PHONE_AT_SIGNUP is false", async () => {
        config.REQUIRE_PHONE_AT_SIGNUP = false;

        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];

        const verifyRes = await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: "verified@example.com", otp: emailOtpSent });

        expect(verifyRes.status).toBe(201);
        expect(verifyRes.body.success).toBe(true);
        expect(verifyRes.body.token).toBeDefined();
        expect(mockSendSms).not.toHaveBeenCalled();

        const user = await User.findOne({ email: validPayload.email });
        expect(user).not.toBeNull();
        expect(user.phoneVerified).toBe(false);
        expect(user.emailVerified).toBe(true);
    });

    // 13. Max 3 SMS per phone number per hour limit
    it("13. rejects SMS dispatch with 429 when max 3 SMS per phone per hour is reached", async () => {
        // Pre-populate 3 SMS logs for the phone number within the last hour
        await SmsLog.create({ phone: validPayload.phone, ip: "127.0.0.1" });
        await SmsLog.create({ phone: validPayload.phone, ip: "127.0.0.1" });
        await SmsLog.create({ phone: validPayload.phone, ip: "127.0.0.1" });

        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];

        const verifyRes = await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: validPayload.email, otp: emailOtpSent });

        expect(verifyRes.status).toBe(429);
        expect(verifyRes.body.success).toBe(false);
        expect(verifyRes.body.error).toMatch(/too many sms requests for this phone number/i);
    });

    // 14. Max 5 SMS per IP per hour limit
    it("14. rejects SMS dispatch with 429 when max 5 SMS per IP per hour is reached", async () => {
        // Pre-populate 5 SMS logs for this IP within the last hour (for other phone numbers)
        for (let i = 0; i < 5; i++) {
            await SmsLog.create({ phone: `+91999990000${i}`, ip: "::ffff:127.0.0.1" });
        }

        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];

        // Supertest typically provides ::ffff:127.0.0.1 or 127.0.0.1
        // Let's populate for 127.0.0.1 as well
        for (let i = 0; i < 5; i++) {
            await SmsLog.create({ phone: `+91999980000${i}`, ip: "127.0.0.1" });
            await SmsLog.create({ phone: `+91999970000${i}`, ip: "::1" });
        }

        const verifyRes = await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: validPayload.email, otp: emailOtpSent });

        expect(verifyRes.status).toBe(429);
        expect(verifyRes.body.success).toBe(false);
        expect(verifyRes.body.error).toMatch(/too many sms requests from this ip address/i);
    });

    // 15. 5 wrong phone code attempts deletes pending record and returns 429
    it("15. wrong phone code increments phone attempts and 5 failures invalidate the signup", async () => {
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const emailOtpSent = mockSendOtpEmail.mock.calls[0][1];
        await request(app)
            .post("/api/auth/register/verify-email")
            .send({ email: validPayload.email, otp: emailOtpSent });

        // Attempts 1 to 4 with incorrect phone code
        for (let i = 1; i <= 4; i++) {
            const failRes = await request(app)
                .post("/api/auth/register/verify-phone")
                .send({ email: validPayload.email, otp: "000000" });

            expect(failRes.status).toBe(400);
            expect(failRes.body.success).toBe(false);
            expect(failRes.body.error).toContain(`${5 - i} attempt(s) remaining`);

            const pending = await PendingSignup.findOne({ email: validPayload.email });
            expect(pending.phoneAttempts).toBe(i);
        }

        // 5th attempt must delete the record and return 429
        const finalFailRes = await request(app)
            .post("/api/auth/register/verify-phone")
            .send({ email: validPayload.email, otp: "000000" });

        expect(finalFailRes.status).toBe(429);
        expect(finalFailRes.body.success).toBe(false);
        expect(finalFailRes.body.error).toMatch(/too many failed attempts/i);

        const deletedPending = await PendingSignup.findOne({ email: validPayload.email });
        expect(deletedPending).toBeNull();
    });

    // 16. Input validation tests for /start
    it("16. validates input fields on /start", async () => {
        // Name too short
        const shortNameRes = await request(app)
            .post("/api/auth/register/start")
            .send({ ...validPayload, name: "A" });
        expect(shortNameRes.status).toBe(400);
        expect(shortNameRes.body.error).toContain("at least 2 characters");

        // Invalid email
        const badEmailRes = await request(app)
            .post("/api/auth/register/start")
            .send({ ...validPayload, email: "not-an-email" });
        expect(badEmailRes.status).toBe(400);
        expect(badEmailRes.body.error).toContain("valid email address");

        // Invalid phone
        const badPhoneRes = await request(app)
            .post("/api/auth/register/start")
            .send({ ...validPayload, phone: "123" });
        expect(badPhoneRes.status).toBe(400);
        expect(badPhoneRes.body.error).toContain("valid phone number");

        // Weak password (less than 8 chars or no numbers/letters)
        const weakPassRes = await request(app)
            .post("/api/auth/register/start")
            .send({ ...validPayload, password: "short" });
        expect(weakPassRes.status).toBe(400);
        expect(weakPassRes.body.error).toContain("at least 8 characters");

        const noNumberPassRes = await request(app)
            .post("/api/auth/register/start")
            .send({ ...validPayload, password: "LettersOnlyHere" });
        expect(noNumberPassRes.status).toBe(400);
        expect(noNumberPassRes.body.error).toContain("one number");
    });

    // 17. Resend validations and non-existent signup handling
    it("17. handles resend channel validation and non-existent pending signup", async () => {
        // Non-existent pending signup returns generic 200
        const nonExistentRes = await request(app)
            .post("/api/auth/register/resend")
            .send({ email: "nonexistent@example.com", channel: "email" });
        expect(nonExistentRes.status).toBe(200);
        expect(nonExistentRes.body.message).toContain("If a pending registration exists");

        // Invalid channel
        const badChannelRes = await request(app)
            .post("/api/auth/register/resend")
            .send({ email: "nonexistent@example.com", channel: "carrier-pigeon" });
        expect(badChannelRes.status).toBe(400);
        expect(badChannelRes.body.error).toContain("valid email and channel");

        // Resend phone before email is verified
        await request(app)
            .post("/api/auth/register/start")
            .send(validPayload);

        const unverifiedPhoneResend = await request(app)
            .post("/api/auth/register/resend")
            .send({ email: validPayload.email, channel: "phone" });
        expect(unverifiedPhoneResend.status).toBe(400);
        expect(unverifiedPhoneResend.body.error).toContain("verify your email before requesting a phone verification code");
    });
});

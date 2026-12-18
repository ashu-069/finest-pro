const { sendEmail, sendOtpEmail } = require("../utils/sendEmail");

describe("sendOtpEmail (backend/utils/sendEmail.js)", () => {
    const originalEnv = { ...process.env };
    let logSpy;

    beforeEach(() => {
        logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
        process.env = { ...originalEnv };
        logSpy.mockRestore();
    });

    it("should log verification code and 10 minutes expiry when SMTP is not configured in development", async () => {
        process.env.NODE_ENV = "development";
        delete process.env.SMTP_HOST;
        delete process.env.SMTP_PORT;
        delete process.env.SMTP_USER;
        delete process.env.SMTP_PASS;

        const result = await sendOtpEmail("user@example.com", "948172");
        expect(result).toEqual({ messageId: "dev-console-fallback" });
        expect(logSpy).toHaveBeenCalled();

        const logOutput = logSpy.mock.calls[0][0];
        expect(logOutput).toContain("user@example.com");
        expect(logOutput).toContain("Your FinNest verification code");
        expect(logOutput).toContain("948172");
        expect(logOutput).toContain("10 minutes");
    });

    it("should support options object { to, otp }", async () => {
        process.env.NODE_ENV = "development";
        delete process.env.SMTP_HOST;

        const result = await sendOtpEmail({ to: "options@example.com", otp: "555123" });
        expect(result).toEqual({ messageId: "dev-console-fallback" });
        expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining("options@example.com")
        );
        expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining("555123")
        );
    });

    it("should throw in production if SMTP is not configured", async () => {
        process.env.NODE_ENV = "production";
        delete process.env.SMTP_HOST;

        await expect(sendOtpEmail("prod@example.com", "123456")).rejects.toThrow(
            /SMTP configuration is missing in production environment/i
        );
    });

    it("should throw when recipient email or OTP is missing", async () => {
        await expect(sendOtpEmail("", "123456")).rejects.toThrow(/recipient email address is required/i);
        await expect(sendOtpEmail("user@example.com", "")).rejects.toThrow(/OTP code is required/i);
    });
});

const sendSms = require("../utils/sms");

describe("SMS Utility (backend/utils/sms.js)", () => {
    const originalEnv = { ...process.env };
    let logSpy;

    beforeEach(() => {
        logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
        process.env = { ...originalEnv };
        logSpy.mockRestore();
    });

    describe("Console Provider", () => {
        it("should log the full message in development or when NODE_ENV is not production", async () => {
            process.env.NODE_ENV = "development";
            process.env.SMS_PROVIDER = "console";

            const result = await sendSms("+919876543210", "Your code is 654321");
            expect(result).toEqual({ success: true, provider: "console" });
            expect(logSpy).toHaveBeenCalledWith(
                expect.stringContaining("Your code is 654321")
            );
        });

        it("should default to console provider when SMS_PROVIDER is unset", async () => {
            process.env.NODE_ENV = "development";
            delete process.env.SMS_PROVIDER;

            const result = await sendSms("+919876543210", "Your code is 123456");
            expect(result).toEqual({ success: true, provider: "console" });
            expect(logSpy).toHaveBeenCalled();
        });

        it("should never log the real code in production mode", async () => {
            process.env.NODE_ENV = "production";
            process.env.SMS_PROVIDER = "console";

            const realCode = "849201";
            await sendSms("+919876543210", `Your FinNest code is ${realCode}`);

            expect(logSpy).toHaveBeenCalled();
            const loggedMessage = logSpy.mock.calls[0][0];
            expect(loggedMessage).not.toContain(realCode);
            expect(loggedMessage).toContain("******");
        });
    });

    describe("Twilio Provider", () => {
        it("should throw an error if Twilio configuration is missing", async () => {
            process.env.SMS_PROVIDER = "twilio";
            delete process.env.TWILIO_ACCOUNT_SID;
            delete process.env.TWILIO_AUTH_TOKEN;
            delete process.env.TWILIO_FROM;

            await expect(sendSms("+919876543210", "Hello")).rejects.toThrow(
                /Twilio configuration is missing/i
            );
        });

        it("should call Twilio Messages API and return sid on success", async () => {
            process.env.SMS_PROVIDER = "twilio";
            process.env.TWILIO_ACCOUNT_SID = "AC_test_account_sid";
            process.env.TWILIO_AUTH_TOKEN = "test_auth_token";
            process.env.TWILIO_FROM = "+1234567890";

            const mockFetch = jest.fn().mockResolvedValue({
                ok: true,
                status: 201,
                json: async () => ({ sid: "SM_test_message_sid_123" })
            });
            global.fetch = mockFetch;

            const result = await sendSms("+919876543210", "Your code is 123456");

            expect(result).toEqual({
                success: true,
                provider: "twilio",
                sid: "SM_test_message_sid_123"
            });
            expect(mockFetch).toHaveBeenCalledWith(
                expect.stringContaining("AC_test_account_sid/Messages.json"),
                expect.objectContaining({
                    method: "POST",
                    headers: expect.objectContaining({
                        Authorization: expect.stringMatching(/^Basic /)
                    })
                })
            );
        });

        it("should throw an error if Twilio returns a non-ok response", async () => {
            process.env.SMS_PROVIDER = "twilio";
            process.env.TWILIO_ACCOUNT_SID = "AC_test_account_sid";
            process.env.TWILIO_AUTH_TOKEN = "test_auth_token";
            process.env.TWILIO_FROM = "+1234567890";

            global.fetch = jest.fn().mockResolvedValue({
                ok: false,
                status: 400,
                statusText: "Bad Request",
                json: async () => ({ message: "Invalid 'To' Phone Number" })
            });

            await expect(sendSms("+919876543210", "Hello")).rejects.toThrow(
                "Invalid 'To' Phone Number"
            );
        });
    });

    describe("Fast2SMS Provider", () => {
        it("should throw an error if Fast2SMS API key is missing", async () => {
            process.env.SMS_PROVIDER = "fast2sms";
            delete process.env.FAST2SMS_API_KEY;

            await expect(sendSms("+919876543210", "Hello")).rejects.toThrow(
                /Fast2SMS configuration is missing/i
            );
        });

        it("should call Fast2SMS bulkV2 API and return requestId on success", async () => {
            process.env.SMS_PROVIDER = "fast2sms";
            process.env.FAST2SMS_API_KEY = "test_fast2sms_api_key";

            const mockFetch = jest.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: async () => ({ return: true, request_id: "req_test_123" })
            });
            global.fetch = mockFetch;

            const result = await sendSms("+919876543210", "Your code is 123456");

            expect(result).toEqual({
                success: true,
                provider: "fast2sms",
                requestId: "req_test_123"
            });
            expect(mockFetch).toHaveBeenCalledWith(
                "https://www.fast2sms.com/dev/bulkV2",
                expect.objectContaining({
                    method: "POST",
                    headers: expect.objectContaining({
                        authorization: "test_fast2sms_api_key"
                    })
                })
            );
        });

        it("should throw an error if Fast2SMS returns return: false", async () => {
            process.env.SMS_PROVIDER = "fast2sms";
            process.env.FAST2SMS_API_KEY = "test_fast2sms_api_key";

            global.fetch = jest.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: async () => ({ return: false, message: ["Invalid Numbers"] })
            });

            await expect(sendSms("+919876543210", "Hello")).rejects.toThrow(
                "Invalid Numbers"
            );
        });
    });

    describe("Input validations", () => {
        it("should throw if phone or message is invalid", async () => {
            await expect(sendSms("", "message")).rejects.toThrow(/valid recipient phone/i);
            await expect(sendSms(null, "message")).rejects.toThrow(/valid recipient phone/i);
            await expect(sendSms("+919876543210", "")).rejects.toThrow(/message body is required/i);
        });

        it("should throw for unsupported providers", async () => {
            process.env.SMS_PROVIDER = "unsupported_provider";
            await expect(sendSms("+919876543210", "message")).rejects.toThrow(/unsupported SMS provider/i);
        });
    });
});

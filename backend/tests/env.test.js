const { validateEnv } = require("../config/env");

describe("Environment Configuration & Validation (backend/config/env.js)", () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
        process.env = { ...originalEnv };
    });

    it("should allow valid configuration in test mode", () => {
        process.env.NODE_ENV = "test";
        process.env.JWT_SECRET = "this_is_a_very_secure_test_secret_32_chars_long";
        const config = validateEnv();

        expect(config.NODE_ENV).toBe("test");
        expect(config.JWT_SECRET).toBe("this_is_a_very_secure_test_secret_32_chars_long");
    });

    it("should throw an error in non-test mode if JWT_SECRET is missing", () => {
        process.env.NODE_ENV = "production";
        delete process.env.JWT_SECRET;

        expect(() => {
            validateEnv();
        }).toThrow(/Fatal: JWT_SECRET environment variable is missing/i);
    });

    it("should throw an error in non-test mode if JWT_SECRET is shorter than 32 characters", () => {
        process.env.NODE_ENV = "production";
        process.env.JWT_SECRET = "too_short_secret";

        expect(() => {
            validateEnv();
        }).toThrow(/Fatal: JWT_SECRET must be at least 32 characters long/i);
    });

    it("should parse comma-separated origins from FRONTEND_URL and CORS_ORIGIN", () => {
        process.env.NODE_ENV = "test";
        process.env.FRONTEND_URL = "https://finnest.com, https://app.finnest.com";
        process.env.CORS_ORIGIN = "https://admin.finnest.com";

        const config = validateEnv();

        expect(config.ALLOWED_PRODUCTION_ORIGINS).toEqual([
            "https://finnest.com",
            "https://app.finnest.com",
            "https://admin.finnest.com"
        ]);
    });
});

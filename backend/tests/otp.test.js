const crypto = require("crypto");
const { generateOtp, hashOtp, verifyOtp } = require("../utils/otp");

describe("OTP Utility (backend/utils/otp.js)", () => {
    describe("generateOtp", () => {
        it("should return a 6-digit numeric string", () => {
            const otp = generateOtp();
            expect(typeof otp).toBe("string");
            expect(otp).toHaveLength(6);
            expect(otp).toMatch(/^\d{6}$/);
        });

        it("should generate values between 100000 and 999999 inclusive", () => {
            for (let i = 0; i < 50; i++) {
                const otp = generateOtp();
                const num = parseInt(otp, 10);
                expect(num).toBeGreaterThanOrEqual(100000);
                expect(num).toBeLessThanOrEqual(999999);
            }
        });

        it("should produce non-identical values across invocations", () => {
            const set = new Set();
            for (let i = 0; i < 20; i++) {
                set.add(generateOtp());
            }
            // With uniform random distribution among 900,000 values, 20 samples should yield > 1 unique value
            expect(set.size).toBeGreaterThan(1);
        });
    });

    describe("hashOtp", () => {
        it("should return a 64-character hex string", () => {
            const hash = hashOtp("123456");
            expect(typeof hash).toBe("string");
            expect(hash).toHaveLength(64);
            expect(hash).toMatch(/^[a-f0-9]{64}$/);
        });

        it("should match known SHA-256 test vectors", () => {
            const knownOtp = "482910";
            const expectedHash = crypto.createHash("sha256").update(knownOtp).digest("hex");
            expect(hashOtp(knownOtp)).toBe(expectedHash);
        });

        it("should handle numeric inputs by converting to string", () => {
            expect(hashOtp(123456)).toBe(hashOtp("123456"));
        });

        it("should throw a TypeError if otp is null or undefined", () => {
            expect(() => hashOtp(null)).toThrow(TypeError);
            expect(() => hashOtp(undefined)).toThrow(TypeError);
        });
    });

    describe("verifyOtp", () => {
        it("should return true when the candidate OTP matches the hash", () => {
            const otp = "839201";
            const hash = hashOtp(otp);
            expect(verifyOtp(otp, hash)).toBe(true);
        });

        it("should return false when the candidate OTP does not match the hash", () => {
            const hash = hashOtp("123456");
            expect(verifyOtp("654321", hash)).toBe(false);
            expect(verifyOtp("123457", hash)).toBe(false);
        });

        it("should return false for invalid hash or mismatched buffer lengths without throwing", () => {
            expect(verifyOtp("123456", "short-hash")).toBe(false);
            expect(verifyOtp("123456", "")).toBe(false);
            expect(verifyOtp("123456", "a".repeat(32))).toBe(false);
        });

        it("should return false for invalid, null, or empty candidate OTPs", () => {
            const hash = hashOtp("123456");
            expect(verifyOtp("", hash)).toBe(false);
            expect(verifyOtp(null, hash)).toBe(false);
            expect(verifyOtp(undefined, hash)).toBe(false);
            expect(verifyOtp({}, hash)).toBe(false);
        });

        it("should work with numeric candidate OTP input", () => {
            const hash = hashOtp("789123");
            expect(verifyOtp(789123, hash)).toBe(true);
            expect(verifyOtp(111111, hash)).toBe(false);
        });
    });
});

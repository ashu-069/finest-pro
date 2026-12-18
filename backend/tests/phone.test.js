const { normalizePhone } = require("../utils/phone");

describe("Phone Utility (backend/utils/phone.js)", () => {
    describe("normalizePhone", () => {
        it("should normalize valid 10-digit Indian numbers with default country IN", () => {
            expect(normalizePhone("9876543210")).toBe("+919876543210");
            expect(normalizePhone("9123456789")).toBe("+919123456789");
        });

        it("should normalize Indian numbers with spaces, dashes, or parentheses", () => {
            expect(normalizePhone("98765-43210")).toBe("+919876543210");
            expect(normalizePhone(" 98765 43210 ")).toBe("+919876543210");
            expect(normalizePhone("+91 98765 43210")).toBe("+919876543210");
            expect(normalizePhone("+91-98765-43210")).toBe("+919876543210");
        });

        it("should normalize international numbers with country code or default country", () => {
            expect(normalizePhone("+14155552671")).toBe("+14155552671");
            expect(normalizePhone("4155552671", "US")).toBe("+14155552671");
            expect(normalizePhone("+447911123456")).toBe("+447911123456");
            expect(normalizePhone("07911 123456", "GB")).toBe("+447911123456");
        });

        it("should return null for invalid phone numbers", () => {
            expect(normalizePhone("123")).toBeNull();
            expect(normalizePhone("abcdefghij")).toBeNull();
            expect(normalizePhone("0000000000")).toBeNull();
            expect(normalizePhone("12345678901234567890")).toBeNull();
        });

        it("should return null for empty, non-string, or falsy inputs", () => {
            expect(normalizePhone("")).toBeNull();
            expect(normalizePhone("   ")).toBeNull();
            expect(normalizePhone(null)).toBeNull();
            expect(normalizePhone(undefined)).toBeNull();
            expect(normalizePhone(1234567890)).toBeNull();
            expect(normalizePhone({})).toBeNull();
            expect(normalizePhone([])).toBeNull();
        });
    });
});

const crypto = require("crypto");

/**
 * Generates a cryptographically secure 6-digit numeric OTP string.
 * Uses crypto.randomInt(100000, 1000000) to ensure uniform distribution in [100000, 999999].
 *
 * @returns {string} 6-digit OTP string
 */
function generateOtp() {
    return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Computes a SHA-256 hash of an OTP string.
 *
 * @param {string|number} otp - Plaintext OTP to hash
 * @returns {string} Hex-encoded SHA-256 digest
 */
function hashOtp(otp) {
    if (otp === undefined || otp === null) {
        throw new TypeError("OTP must be provided to hash");
    }
    return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

/**
 * Verifies a candidate OTP against a stored SHA-256 hash using crypto.timingSafeEqual.
 *
 * @param {string|number} otp - Candidate OTP
 * @param {string} hash - Hex-encoded SHA-256 hash to compare against
 * @returns {boolean} True if OTP matches the hash, false otherwise
 */
function verifyOtp(otp, hash) {
    if (otp === undefined || otp === null || !hash || typeof hash !== "string") {
        return false;
    }

    const otpStr = String(otp);
    if (!otpStr) {
        return false;
    }

    try {
        const computedHash = hashOtp(otpStr);
        const computedBuf = Buffer.from(computedHash, "utf8");
        const targetBuf = Buffer.from(hash, "utf8");

        if (computedBuf.length !== targetBuf.length) {
            return false;
        }

        return crypto.timingSafeEqual(computedBuf, targetBuf);
    } catch {
        return false;
    }
}

module.exports = {
    generateOtp,
    hashOtp,
    verifyOtp
};

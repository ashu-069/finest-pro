const { parsePhoneNumberFromString } = require("libphonenumber-js");

/**
 * Normalizes an input phone number to E.164 format.
 *
 * @param {string} input - Raw phone number input
 * @param {string} [defaultCountry="IN"] - Default ISO-3166-1 alpha-2 country code (default "IN")
 * @returns {string|null} E.164 formatted phone number string (e.g. "+919876543210") or null if invalid
 */
function normalizePhone(input, defaultCountry = "IN") {
    if (!input || typeof input !== "string") {
        return null;
    }

    try {
        const parsed = parsePhoneNumberFromString(input.trim(), defaultCountry);
        if (parsed && parsed.isValid()) {
            return parsed.number;
        }
        return null;
    } catch {
        return null;
    }
}

normalizePhone.normalizePhone = normalizePhone;
module.exports = normalizePhone;
module.exports.normalizePhone = normalizePhone;

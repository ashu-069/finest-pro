/**
 * Sends an SMS message to a phone number.
 * Provider is selected via process.env.SMS_PROVIDER:
 * - "console" (default when NODE_ENV !== "production" or SMS_PROVIDER is unset): logs to console
 * - "twilio": sends via Twilio Messages REST API using TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
 *
 * In production mode, the real OTP code is never logged to stdout/stderr.
 *
 * @param {string} phone - Recipient phone number (E.164 format)
 * @param {string} message - Message text to send
 * @returns {Promise<Object>} Result object with provider details
 */
async function sendSms(phone, message) {
    if (!phone || typeof phone !== "string") {
        throw new Error("A valid recipient phone number is required.");
    }
    if (!message || typeof message !== "string") {
        throw new Error("A message body is required.");
    }

    const provider = (process.env.SMS_PROVIDER || "console").toLowerCase();

    if (provider === "console") {
        if (process.env.NODE_ENV === "production") {
            // Mask any numeric verification codes in production logs to prevent leaking secrets
            const maskedMessage = message.replace(/\b\d{4,8}\b/g, "******");
            console.log(`[SMS Console Provider] To: ${phone} | Message: ${maskedMessage}`);
        } else {
            console.log(`[SMS Console Provider] To: ${phone} | Message: ${message}`);
        }
        return { success: true, provider: "console" };
    }

    if (provider === "twilio") {
        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const from = process.env.TWILIO_FROM;

        if (!accountSid || !authToken || !from) {
            throw new Error("Twilio configuration is missing. TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM are required.");
        }

        const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
        const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
        const bodyParams = new URLSearchParams({
            To: phone,
            From: from,
            Body: message
        });

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Basic ${auth}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: bodyParams.toString()
        });

        const data = await response.json();
        if (!response.ok) {
            const errorMsg = data && data.message ? data.message : `Twilio API error (${response.status})`;
            throw new Error(errorMsg);
        }

        return {
            success: true,
            provider: "twilio",
            sid: data.sid
        };
    }

    if (provider === "fast2sms") {
        const apiKey = process.env.FAST2SMS_API_KEY;
        if (!apiKey) {
            throw new Error("Fast2SMS configuration is missing. FAST2SMS_API_KEY is required.");
        }

        const digits = phone.replace(/\D/g, "");
        const nationalNumber = digits.length > 10 ? digits.slice(-10) : digits;

        const url = "https://www.fast2sms.com/dev/bulkV2";
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "authorization": apiKey,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                route: "q",
                message: message,
                language: "english",
                flash: 0,
                numbers: nationalNumber
            })
        });

        const data = await response.json();
        if (!response.ok || (data && data.return === false)) {
            const errorMsg = data && data.message ? (Array.isArray(data.message) ? data.message.join(", ") : data.message) : `Fast2SMS API error (${response.status})`;
            throw new Error(errorMsg);
        }

        return {
            success: true,
            provider: "fast2sms",
            requestId: data.request_id
        };
    }

    throw new Error(`Unsupported SMS provider: ${provider}`);
}

sendSms.sendSms = sendSms;
module.exports = sendSms;
module.exports.sendSms = sendSms;

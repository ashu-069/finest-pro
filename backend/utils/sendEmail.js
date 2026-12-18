const nodemailer = require("nodemailer");

/**
 * Sends an email using Nodemailer and SMTP configuration from environment variables.
 * If SMTP is not configured and NODE_ENV !== "production", logs to console instead.
 *
 * @param {Object} options
 * @param {string} options.to - Recipient email address
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text body
 * @param {string} [options.html] - Optional HTML body
 * @param {string} [options.resetUrl] - Direct reset link for fallback logging
 * @returns {Promise<Object>} Nodemailer send info or fallback object
 */
async function sendEmail({ to, subject, text, html, resetUrl }) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, NODE_ENV } = process.env;

    const hasSmtpConfig = Boolean(SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS);

    if (!hasSmtpConfig) {
        if (NODE_ENV !== "production") {
            if (resetUrl) {
                console.log(`[sendEmail] SMTP not configured. Password reset link for ${to}: ${resetUrl}`);
            } else {
                console.log(`[sendEmail] SMTP not configured. Verification code for ${to} | Subject: "${subject}":\n${text}`);
            }
            return { messageId: "dev-console-fallback" };
        }
        throw new Error("SMTP configuration is missing in production environment.");
    }

    const port = parseInt(SMTP_PORT, 10) || 587;
    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: port,
        secure: port === 465,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        }
    });

    const info = await transporter.sendMail({
        from: EMAIL_FROM || `"FinNest" <${SMTP_USER}>`,
        to,
        subject,
        text,
        html
    });

    return info;
}

/**
 * Sends a plain OTP verification email.
 * Subject: "Your FinNest verification code"
 * States the code and that it expires in 10 minutes.
 * Logs to console when SMTP is not configured outside production.
 *
 * @param {string|Object} toOrOptions - Recipient email string or options object { to, otp }
 * @param {string|number} [code] - 6-digit OTP code when first parameter is recipient email
 * @returns {Promise<Object>} Nodemailer send info or fallback object
 */
async function sendOtpEmail(toOrOptions, code) {
    let to;
    let otp;

    if (typeof toOrOptions === "object" && toOrOptions !== null) {
        to = toOrOptions.to;
        otp = toOrOptions.otp || toOrOptions.code;
    } else {
        to = toOrOptions;
        otp = code;
    }

    if (!to || typeof to !== "string") {
        throw new Error("Recipient email address is required.");
    }
    if (!otp) {
        throw new Error("OTP code is required.");
    }

    const otpStr = String(otp);
    const subject = "Your FinNest verification code";
    const text = `Your FinNest verification code is: ${otpStr}\n\nThis verification code expires in 10 minutes. If you did not request this code, please ignore this email.`;
    const html = `
        <div style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;background:#0d1f3c;color:#f8fafc;border-radius:16px;">
            <h2 style="color:#60A5FA;margin-top:0;">Your FinNest verification code</h2>
            <p style="font-size:15px;line-height:1.6;color:#cbd5e1;">Your verification code is below. This code expires in <strong>10 minutes</strong>.</p>
            <div style="margin:24px 0;text-align:center;">
                <span style="font-size:32px;font-weight:700;letter-spacing:6px;color:#38BDF8;background:rgba(56,189,248,0.1);padding:12px 24px;border-radius:12px;display:inline-block;border:1px solid rgba(56,189,248,0.3);">${otpStr}</span>
            </div>
            <p style="font-size:12px;color:#64748b;margin-top:24px;">If you did not request this verification code, please ignore this email.</p>
        </div>
    `;

    return sendEmail({ to, subject, text, html });
}

sendEmail.sendEmail = sendEmail;
sendEmail.sendOtpEmail = sendOtpEmail;
module.exports = sendEmail;
module.exports.sendOtpEmail = sendOtpEmail;

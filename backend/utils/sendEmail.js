const nodemailer = require("nodemailer");

/**
 * Sends an email using Nodemailer and SMTP configuration from environment variables.
 * If SMTP is not configured and NODE_ENV !== "production", logs the reset link to console instead.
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
            console.log(`[sendEmail] SMTP not configured. Password reset link for ${to}: ${resetUrl || text}`);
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

sendEmail.sendEmail = sendEmail;
module.exports = sendEmail;

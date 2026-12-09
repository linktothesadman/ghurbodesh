const nodemailer = require("nodemailer");

// Uses SMTP settings from .env when present; otherwise creates a free Ethereal test inbox.
// Sending never blocks or fails the request that triggered it.
let transporterPromise;

function getTransporter() {
  if (!transporterPromise) {
    transporterPromise = (async () => {
      if (process.env.SMTP_HOST) {
        return nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        });
      }
      const account = await nodemailer.createTestAccount();
      return nodemailer.createTransport({ host: account.smtp.host, port: account.smtp.port, secure: account.smtp.secure, auth: { user: account.user, pass: account.pass } });
    })().catch((err) => {
      transporterPromise = undefined; // try again next time
      throw err;
    });
  }
  return transporterPromise;
}

async function sendMail({ to, subject, html }) {
  if (!to) return null;
  try {
    const transporter = await getTransporter();
    const info = await transporter.sendMail({ from: process.env.MAIL_FROM || "GhurboDesh <no-reply@ghurbodesh.test>", to, subject, html });
    const preview = nodemailer.getTestMessageUrl(info);
    if (preview) console.log(`Email preview: ${preview}`);
    return info;
  } catch (err) {
    console.warn(`Email to ${to} was not sent: ${err.message}`);
    return null;
  }
}

module.exports = { sendMail };

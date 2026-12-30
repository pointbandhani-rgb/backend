// Backend / Express API | PROJECT COMMENT: Is file mein external service, mailer, AI, ya reusable backend service rakha gaya hai. | Location: backend/services/mailer.js
const nodemailer = require("nodemailer");
const path = require("path");
const tls = require("tls");
const PDFDocument = require("pdfkit");

// Name ko email ke HTML me safe banata hai
function safeText(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function mailReady() {
    return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createMailTransporter() {
    const options = {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    };

    if (typeof tls.getCACertificates === "function") {
        options.tls = {
            ca: [
                ...tls.rootCertificates,
                ...tls.getCACertificates("system")
            ]
        };
    }

    return nodemailer.createTransport(options);
}

async function sendHtmlMail(to, subject, html, text, attachments) {
    if (!mailReady()) {
        return false;
    }

    const transporter = createMailTransporter();

    await transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: to,
        subject: subject,
        text: text,
        html: html,
        attachments: attachments || []
    });

    return true;
}

async function sendTextMail(to, subject, text, attachments) {
    if (!mailReady()) {
        return false;
    }

    const transporter = createMailTransporter();
    await transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: to,
        subject: subject,
        text: text,
        attachments: attachments || []
    });

    return true;
}

// Naye user ko welcome email (logo email ke andar hi jata hai, hosting ki zaroorat nahi)
async function sendWelcomeEmail(user) {
    try {
        const siteUrl = String(process.env.CLIENT_URL || "http://localhost:3000").split(",")[0].trim();
        const supportEmail = process.env.SUPPORT_EMAIL || process.env.SMTP_USER;
        const name = safeText(user.name);
        const email = safeText(user.email);

        const html = `
<div style="margin:0;padding:0;background:#efeadd;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#efeadd;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background:#ffffff;border:1px solid #ddd3bb;">

          <tr>
            <td align="center" style="background:#17301f;padding:40px 20px 34px;">
              <img src="cid:ABJourneyslogo" width="92" height="92" alt="AB Journeys" style="display:block;border-radius:50%;border:2px solid #e6c997;margin:0 auto;">
              <div style="font-family:Georgia,'Times New Roman',serif;color:#ffffff;font-size:34px;margin-top:18px;letter-spacing:1px;">AB Journeys</div>
              <div style="font-family:Arial,sans-serif;color:#e6c997;font-size:11px;letter-spacing:4px;margin-top:10px;">CURATED JOURNEYS &middot; INTELLIGENTLY PLANNED</div>
            </td>
          </tr>

          <tr>
            <td style="height:4px;background:#b08d57;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <tr>
            <td style="padding:40px 44px 8px;font-family:Georgia,'Times New Roman',serif;color:#1f2a23;">
              <div style="font-family:Arial,sans-serif;font-size:11px;letter-spacing:4px;color:#8f6f3c;margin-bottom:12px;">WELCOME ABOARD</div>
              <h1 style="margin:0 0 18px;font-weight:400;font-size:30px;line-height:1.25;color:#17301f;">Dear ${name},</h1>
              <p style="margin:0 0 14px;font-size:16px;line-height:1.85;color:#3d453f;">
                It is our pleasure to welcome you to AB Journeys. Your account has been created successfully
                and is ready to use.
              </p>
              <p style="margin:0;font-size:16px;line-height:1.85;color:#3d453f;">
                From finding the right flight to shaping a day-wise itinerary with AI, everything you need for
                your next journey is now in one refined place.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 44px 8px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf6ea;border:1px solid #e8dfc6;">
                <tr>
                  <td style="padding:16px 20px;font-family:Arial,sans-serif;font-size:13px;color:#4d5249;line-height:1.7;">
                    <b style="color:#17301f;">Your account email</b><br>${email}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 44px 6px;font-family:Arial,sans-serif;">
              <div style="font-size:11px;letter-spacing:4px;color:#8f6f3c;margin-bottom:14px;">GETTING STARTED</div>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="44" valign="top" style="padding:12px 0;font-family:Georgia,serif;font-size:26px;color:#b08d57;">01</td>
                  <td style="padding:12px 0;border-bottom:1px solid #eee6d2;font-size:15px;color:#1f2a23;">
                    <b>Plan with AI</b><br>
                    <span style="color:#6b6f64;font-size:14px;line-height:1.6;">Tell us where you want to go and receive a day-wise itinerary with budget ideas.</span>
                  </td>
                </tr>
                <tr>
                  <td width="44" valign="top" style="padding:12px 0;font-family:Georgia,serif;font-size:26px;color:#b08d57;">02</td>
                  <td style="padding:12px 0;border-bottom:1px solid #eee6d2;font-size:15px;color:#1f2a23;">
                    <b>Search flights and stays</b><br>
                    <span style="color:#6b6f64;font-size:14px;line-height:1.6;">Compare fares, hotels, ratings and guest reviews from one search bar.</span>
                  </td>
                </tr>
                <tr>
                  <td width="44" valign="top" style="padding:12px 0;font-family:Georgia,serif;font-size:26px;color:#b08d57;">03</td>
                  <td style="padding:12px 0;font-size:15px;color:#1f2a23;">
                    <b>Travel with confidence</b><br>
                    <span style="color:#6b6f64;font-size:14px;line-height:1.6;">Keep trips, bookings, documents and safety tools together in your account.</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:28px 44px 38px;">
              <a href="${siteUrl}/planner" style="display:inline-block;background:#b08d57;color:#ffffff;text-decoration:none;padding:15px 38px;font-family:Arial,sans-serif;font-size:13px;letter-spacing:2px;">PLAN MY FIRST TRIP</a>
              <div style="font-family:Arial,sans-serif;font-size:13px;margin-top:16px;">
                <a href="${siteUrl}/destinations" style="color:#8f6f3c;">Explore destinations</a>
                &nbsp;&nbsp;|&nbsp;&nbsp;
                <a href="${siteUrl}/membership" style="color:#8f6f3c;">View membership</a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="background:#17301f;padding:26px 44px;font-family:Arial,sans-serif;font-size:12px;line-height:1.8;color:#c9d2c4;text-align:center;">
              <div style="color:#e6c997;letter-spacing:3px;font-size:11px;margin-bottom:8px;">NEED ASSISTANCE?</div>
              Write to us at <a href="mailto:${supportEmail}" style="color:#e6c997;">${supportEmail}</a>
              or visit our <a href="${siteUrl}/contact" style="color:#e6c997;">contact page</a>.<br>
              <span style="color:#8fa08f;">You received this email because an account was created on AB Journeys with this address.</span>
              <div style="margin-top:12px;color:#8fa08f;">&copy; AB Journeys. All rights reserved.</div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</div>`;

        const text =
            "Dear " + user.name + ",\n\n" +
            "It is our pleasure to welcome you to AB Journeys. Your account has been created successfully and is ready to use.\n\n" +
            "Account email: " + user.email + "\n\n" +
            "Getting started:\n" +
            "1. Plan with AI - get a day-wise itinerary with budget ideas.\n" +
            "2. Search flights and stays - compare fares, hotels and reviews.\n" +
            "3. Travel with confidence - keep trips, bookings and documents together.\n\n" +
            "Plan your first trip: " + siteUrl + "/planner\n\n" +
            "Need assistance? Write to " + supportEmail + " or visit " + siteUrl + "/contact\n\n" +
            "Warm regards,\nTeam AB Journeys";

        const logo = [
            {
                filename: "ab-journeys-logo.png",
                path: path.join(__dirname, "../assets/logo-round.png"),
                cid: "ABJourneyslogo"
            }
        ];

        return await sendHtmlMail(user.email, "Welcome to AB Journeys, your account is ready", html, text, logo);
    }
    catch (error) {
        console.log("Welcome email failed: " + error.message);
        return false;
    }
}

function makePaymentTicket(user, payment) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margin: 52 });
        const chunks = [];
        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        doc.rect(0, 0, 595, 140).fill("#17301f");
        doc.fillColor("#ffffff").fontSize(25).text("AB Journeys", 52, 42);
        doc.fontSize(10)
            .fillColor("#e6c997")
            .text("PREMIUM MEMBERSHIP TICKET", 52, 82);
        doc.fillColor("#c9d2c4")
            .fontSize(11)
            .text("PAYMENT CONFIRMED", 52, 105);

        doc.fillColor("#17301f").fontSize(20).moveDown(5).text("Payment Confirmation");
        doc.moveDown();
        doc.fillColor("#26394b").fontSize(11);
        doc.text("Traveler: " + (user.name || "Member"));
        doc.text("Email: " + (user.email || "Not provided"));
        doc.text("Plan: " + (payment.plan === "yearly" ? "Premium Yearly" : "Premium Monthly"));
        doc.text("Amount: INR " + (payment.amount / 100).toFixed(2));
        doc.text("Payment ID: " + payment.paymentId);
        doc.text("Order ID: " + payment.orderId);
        doc.text("Valid until: " + payment.expiresAt.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }));

        doc.moveDown(2);
        doc.rect(52, doc.y, 491, 70).fill("#faf6ea");
        doc.fillColor("#17301f").fontSize(12).text("Your premium benefits are now active.", 68, doc.y - 54);
        doc.fillColor("#65788b").fontSize(9).text(
            "Keep this ticket for your records. This document confirms payment and premium activation for your AB Journeys account.",
            68,
            doc.y - 28,
            { width: 459, lineGap: 3 }
        );

        doc.moveDown(5);
        doc.fillColor("#65788b").fontSize(9).text("Thank you for choosing AB Journeys.");
        doc.end();
    });
}

async function sendPaymentConfirmationEmail(user, payment) {
    try {
        const siteUrl = String(process.env.CLIENT_URL || "http://localhost:3000").split(",")[0].trim();
        const supportEmail = process.env.SUPPORT_EMAIL || process.env.SMTP_USER;
        const name = safeText(user.name);
        const email = safeText(user.email);
        const planName = payment.plan === "yearly" ? "Premium Yearly" : "Premium Monthly";
        const amount = "INR " + (payment.amount / 100).toFixed(2);
        const expires = payment.expiresAt.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });
        const ticket = await makePaymentTicket(user, payment);

        const html = `
<div style="margin:0;padding:0;background:#efeadd;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#efeadd;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background:#ffffff;border:1px solid #ddd3bb;">
          <tr>
            <td align="center" style="background:#17301f;padding:36px 20px 30px;">
              <img src="cid:ABJourneyslogo" width="92" height="92" alt="AB Journeys" style="display:block;border-radius:50%;border:2px solid #e6c997;margin:0 auto;">
              <div style="font-family:Georgia,'Times New Roman',serif;color:#ffffff;font-size:32px;margin-top:16px;">AB Journeys</div>
              <div style="font-family:Arial,sans-serif;color:#e6c997;font-size:11px;letter-spacing:4px;margin-top:8px;">PAYMENT CONFIRMATION</div>
            </td>
          </tr>
          <tr><td style="height:4px;background:#b08d57;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr>
            <td style="padding:38px 44px 10px;font-family:Georgia,'Times New Roman',serif;color:#17301f;">
              <h1 style="margin:0 0 16px;font-size:30px;font-weight:400;">Dear ${name},</h1>
              <p style="margin:0;font-family:Arial,sans-serif;font-size:16px;line-height:1.8;color:#3d453f;">Your <b>${planName}</b> payment has been confirmed and premium access is now active.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 44px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf6ea;border:1px solid #e8dfc6;font-family:Arial,sans-serif;font-size:13px;color:#4d5249;">
                <tr><td style="padding:14px 18px;border-bottom:1px solid #eee6d2;"><b style="color:#17301f;">Account</b><br>${email}</td></tr>
                <tr><td style="padding:14px 18px;border-bottom:1px solid #eee6d2;"><b style="color:#17301f;">Plan</b><br>${planName}</td></tr>
                <tr><td style="padding:14px 18px;border-bottom:1px solid #eee6d2;"><b style="color:#17301f;">Amount paid</b><br>${amount}</td></tr>
                <tr><td style="padding:14px 18px;border-bottom:1px solid #eee6d2;"><b style="color:#17301f;">Payment ID</b><br>${payment.paymentId}</td></tr>
                <tr><td style="padding:14px 18px;border-bottom:1px solid #eee6d2;"><b style="color:#17301f;">Order ID</b><br>${payment.orderId}</td></tr>
                <tr><td style="padding:14px 18px;"><b style="color:#17301f;">Valid until</b><br>${expires}</td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:14px 44px 38px;font-family:Arial,sans-serif;">
              <a href="${siteUrl}/membership" style="display:inline-block;background:#b08d57;color:#ffffff;text-decoration:none;padding:15px 38px;font-size:13px;letter-spacing:2px;">VIEW PREMIUM</a>
              <div style="font-size:13px;margin-top:16px;"><a href="${siteUrl}/contact" style="color:#8f6f3c;">Need assistance?</a></div>
            </td>
          </tr>
          <tr>
            <td style="background:#17301f;padding:24px 44px;font-family:Arial,sans-serif;font-size:12px;line-height:1.8;color:#c9d2c4;text-align:center;">
              Write to us at <a href="mailto:${supportEmail}" style="color:#e6c997;">${supportEmail}</a><br>
              <span style="color:#8fa08f;">Your premium membership ticket is attached to this email.</span>
              <div style="margin-top:12px;color:#8fa08f;">&copy; AB Journeys. All rights reserved.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>`;

        const text =
            "Dear " + user.name + ",\n\n" +
            "Your " + planName + " payment has been confirmed and premium access is now active.\n\n" +
            "Account: " + user.email + "\n" +
            "Amount: " + amount + "\n" +
            "Payment ID: " + payment.paymentId + "\n" +
            "Order ID: " + payment.orderId + "\n" +
            "Valid until: " + expires + "\n\n" +
            "Your premium membership ticket is attached.\n\n" +
            "Warm regards,\nTeam AB Journeys";

        const attachments = [
            {
                filename: "ab-journeys-logo.png",
                path: path.join(__dirname, "../assets/logo-round.png"),
                cid: "ABJourneyslogo"
            },
            {
                filename: "AB-Journeys-Premium-Ticket.pdf",
                content: ticket,
                contentType: "application/pdf"
            }
        ];

        return await sendHtmlMail(user.email, "Payment confirmed - your AB Journeys premium ticket", html, text, attachments);
    }
    catch (error) {
        console.log("Payment confirmation email failed: " + error.message);
        return false;
    }
}

module.exports = { sendHtmlMail, sendTextMail, sendWelcomeEmail, sendPaymentConfirmationEmail };

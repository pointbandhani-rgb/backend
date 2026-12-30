// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/bookingDocuments.js
const express = require("express");
const PDFDocument = require("pdfkit");
const Booking = require("../models/Booking");
const ContactMessage = require("../models/ContactMessage");
const { sendTextMail } = require("../services/mailer");
const router = express.Router();
function makePdf(booking) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margin: 52 });
        const chunks = [];
        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        doc.rect(0, 0, 595, 130).fill("#0b2038");
        doc.fillColor("#ffffff").fontSize(25).text("AB Journeys", 52, 45);
        doc.fontSize(10)
            .fillColor("#8ddfff")
            .text("TRAVEL REQUEST / BOOKING SUMMARY", 52, 82);
        doc.moveDown(4);
        doc.fillColor("#102a43").fontSize(18).text("Your journey details");
        doc.moveDown();
        doc.fontSize(11).fillColor("#26394b");
        doc.text("Reference: " + booking._id);
        doc.text("Service: " + booking.kind);
        doc.text("Traveler: " + (booking.name || "Traveler"));
        doc.text("Email: " + (booking.email || "Not provided"));
        doc.text("Destination: " + (booking.destination || "As requested"));
        doc.text("Status: " + booking.status);
        doc.moveDown();
        doc.fontSize(10)
            .fillColor("#65788b")
            .text(
                "Important: This document confirms that your request was received by AB Journeys. It is not an airline ticket, hotel voucher or provider-confirmed booking. Final confirmation, payment and ticket issuance must come from the travel provider.",
                { width: 490, lineGap: 5 },
            );
        doc.moveDown(3);
        doc.fontSize(9).text("Thank you for planning with AB Journeys.");
        doc.end();
    });
}
async function sendMail(to, subject, text, attachment) {
    const attachments = attachment
        ? [
              {
                  filename: "AB Journeys-Booking-Summary.pdf",
                  content: attachment,
                  contentType: "application/pdf",
              },
          ]
        : [];
    return await sendTextMail(to, subject, text, attachments);
}
router.post("/request", async (req, res) => {
    try {
        const body = req.body || {};
        if (!body.email || !body.service)
            return res
                .status(400)
                .json({ message: "Email and service are required." });
        const booking = await Booking.create({
            kind: ["flight", "hotel", "activity"].includes(body.service)
                ? body.service
                : "custom",
            provider: "AB Journeys request desk",
            name: body.name || "Traveler",
            email: body.email,
            destination: body.destination || body.to || "Not specified",
            details: body,
            status: "requested",
        });
        const pdf = await makePdf(booking);
        let emailSent = false;
        let emailMessage = "";
        try {
            emailSent = await sendMail(
                body.email,
                "Your AB Journeys travel request",
                "Your request reference is " +
                    booking._id +
                    ". This is not a provider-confirmed ticket.",
                pdf,
            );
            emailMessage = emailSent
                ? "A copy was emailed to you."
                : "Email delivery is not configured. Configure SMTP to email the PDF.";
        }

        catch (mailError) {
            console.error("Booking email failed:", mailError.message);
            emailMessage = "The PDF was created, but email delivery failed. Please contact support.";
        }
        res.json({
            message: "Travel request saved.",
            reference: String(booking._id),
            emailSent,
            emailMessage,
            pdf: pdf.toString("base64"),
            status: "requested",
        });
    }

    catch (error) {
        res.status(500).json({
            message: "Unable to save booking request.",
            error: error.message,
        });
    }
});
router.post("/contact", async (req, res) => {
    try {
        const body = req.body || {};

        if (!body.email || !body.message) {
            res.status(400).json({
                message: "Email and message are required.",
            });
            return;
        }

        // Admin panel ke Messages section me dikhane ke liye database me save
        await ContactMessage.create({
            name: String(body.name || "").slice(0, 80),
            email: String(body.email).slice(0, 120),
            phone: String(body.phone || "").slice(0, 20),
            countryCode: String(body.countryCode || "").slice(0, 6),
            message: String(body.message).slice(0, 3000),
        });

        let emailSent = false;

        if (process.env.SUPPORT_EMAIL) {
            try {
                const phoneLine = body.phone
                    ? (body.countryCode || "") + " " + body.phone
                    : "Not provided";
                const text =
                    "Name: " +
                    (body.name || "Not provided") +
                    "\nEmail: " +
                    body.email +
                    "\nPhone: " +
                    phoneLine +
                    "\n\n" +
                    body.message;
                emailSent = await sendMail(
                    process.env.SUPPORT_EMAIL,
                    "AB Journeys website enquiry",
                    text,
                );
            }

            catch (mailError) {
                console.error("Contact email failed:", mailError.message);
            }
        }

        res.json({
            message: emailSent
                ? "Your message has been sent to our support team."
                : "Thank you. Your message has been received and our team will reply soon.",
            emailSent: emailSent,
        });
    }

    catch (error) {
        res.status(500).json({
            message: "Unable to send your message.",
            error: error.message,
        });
    }
});

module.exports = router;

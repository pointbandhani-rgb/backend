// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/flightBookings.js
const express = require("express");
const crypto = require("crypto");
const PDFDocument = require("pdfkit");
const Booking = require("../models/Booking");
const { protect } = require("../middleware/auth");
const { sendHtmlMail } = require("../services/mailer");
const { convertInr, formatCurrencyAmount } = require("../services/currency");

const router = express.Router();

function demoCheckoutEnabled() {
    return Boolean(
        process.env.RAZORPAY_KEY_ID &&
            process.env.RAZORPAY_KEY_ID.startsWith("rzp_test_") &&
            process.env.RAZORPAY_KEY_SECRET,
    );
}

function safeValue(value, maxLength) {
    return String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, maxLength);
}

function flightForReceipt(flight) {
    if (
        !flight ||
        !Array.isArray(flight.legs) ||
        flight.legs.length === 0 ||
        flight.legs.some((leg) => !leg || typeof leg !== "object")
    ) {
        return null;
    }

    const price = Number(flight.price);
    if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
        return null;
    }

    return {
        price: Math.round(price * 100) / 100,
        airline: safeValue(flight.legs.map((leg) => leg.airline).filter(Boolean).join(" + "), 120),
        flightNumbers: safeValue(flight.legs.map((leg) => leg.flightNumber).filter(Boolean).join(", "), 120),
        from: safeValue(flight.legs[0].from, 20),
        to: safeValue(flight.legs[flight.legs.length - 1].to, 20),
        departure: safeValue(flight.legs[0].depTime, 40),
        arrival: safeValue(flight.legs[flight.legs.length - 1].arrTime, 40),
        stops: flight.legs.length - 1,
        totalDuration: Number(flight.totalDuration) || 0,
    };
}

function makeDemoPdf(booking, paymentId) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margin: 52 });
        const chunks = [];
        const flight = booking.details.flight;
        const pageWidth = 595;
        const contentWidth = 491;
        const receiptId = safeValue(booking._id, 40);
        const paymentReference = safeValue(paymentId, 100);
        const accountEmail = safeValue(booking.email, 120);
        const departure = safeValue(flight.departure || "Not available", 32);
        const arrival = safeValue(flight.arrival || "Not available", 32);
        const stops = flight.stops === 0 ? "Nonstop" : flight.stops + " stop" + (flight.stops === 1 ? "" : "s");

        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        doc.rect(0, 0, pageWidth, 145).fill("#10233f");
        doc.rect(0, 141, pageWidth, 4).fill("#c8a45d");
        doc.circle(78, 62, 27).fill("#c8a45d");
        doc.circle(78, 62, 23).fill("#10233f");
        doc.fillColor("#f3d894").font("Helvetica-Bold").fontSize(13).text("AB", 57, 56, {
            width: 42,
            align: "center",
        });
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(19).text("AB JOURNEYS", 117, 42);
        doc.fillColor("#d8e0eb").font("Helvetica").fontSize(8).text("TRAVEL, THOUGHTFULLY PLANNED", 118, 70, {
            characterSpacing: 1.2,
        });
        doc.roundedRect(410, 45, 133, 29, 8).lineWidth(1).strokeColor("#c8a45d").stroke();
        doc.fillColor("#f3d894").font("Helvetica-Bold").fontSize(8).text("PAYMENT RECEIPT", 410, 55, {
            width: 133,
            align: "center",
            characterSpacing: 0.6,
        });

        doc.fillColor("#b18c48").font("Helvetica-Bold").fontSize(8).text("FLIGHT SELECTION", 52, 174, {
            characterSpacing: 1.2,
        });
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(23).text("Payment receipt", 52, 191);
        doc.fillColor("#718096").font("Helvetica").fontSize(8).text("RECEIPT REF", 390, 192, {
            width: 153,
            align: "right",
            characterSpacing: 0.8,
        });
        doc.fillColor("#34445a").font("Helvetica").fontSize(9).text(receiptId, 390, 206, {
            width: 153,
            align: "right",
        });

        doc.roundedRect(52, 236, contentWidth, 116, 10).fillAndStroke("#f4f6f9", "#e0e6ed");
        doc.fillColor("#7c8796").font("Helvetica-Bold").fontSize(7).text("FROM", 72, 253, {
            characterSpacing: 1,
        });
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(24).text(flight.from || "—", 72, 266, {
            width: 150,
        });
        doc.fillColor("#526174").font("Helvetica").fontSize(8).text(departure, 72, 300, {
            width: 165,
        });
        doc.fillColor("#7c8796").font("Helvetica-Bold").fontSize(7).text("TO", 374, 253, {
            characterSpacing: 1,
        });
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(24).text(flight.to || "—", 374, 266, {
            width: 150,
        });
        doc.fillColor("#526174").font("Helvetica").fontSize(8).text(arrival, 374, 300, {
            width: 165,
        });
        doc.moveTo(230, 283).lineTo(362, 283).lineWidth(1.5).strokeColor("#c8a45d").stroke();
        doc.circle(230, 283, 3).fill("#c8a45d");
        doc.circle(362, 283, 3).fill("#c8a45d");
        doc.fillColor("#7c8796").font("Helvetica").fontSize(7).text("FLIGHT ROUTE", 250, 270, {
            width: 92,
            align: "center",
            characterSpacing: 0.5,
        });
        doc.fillColor("#526174").font("Helvetica").fontSize(8).text(stops, 250, 292, {
            width: 92,
            align: "center",
        });

        doc.roundedRect(52, 370, contentWidth, 126, 10).fillAndStroke("#ffffff", "#e0e6ed");
        const drawField = (label, value, x, y, width) => {
            doc.fillColor("#7c8796").font("Helvetica-Bold").fontSize(7).text(label.toUpperCase(), x, y, {
                width,
                characterSpacing: 0.7,
            });
            doc.fillColor("#26394b").font("Helvetica-Bold").fontSize(10).text(value || "Not available", x, y + 14, {
                width,
                height: 14,
                ellipsis: true,
            });
        };
        drawField("Airline", flight.airline, 70, 389, 210);
        drawField("Flight number", flight.flightNumbers, 315, 389, 208);
        drawField("Stops", stops, 70, 443, 210);
        drawField("Account", accountEmail, 315, 443, 208);
        doc.moveTo(296, 388).lineTo(296, 478).lineWidth(0.7).strokeColor("#edf0f4").stroke();
        doc.moveTo(70, 430).lineTo(523, 430).lineWidth(0.7).strokeColor("#edf0f4").stroke();

        doc.roundedRect(52, 518, contentWidth, 124, 10).fill("#10233f");
        doc.fillColor("#d8e0eb").font("Helvetica-Bold").fontSize(7).text("PAYMENT DETAILS", 70, 536, {
            characterSpacing: 1,
        });
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(22).text(
            formatCurrencyAmount(booking.total, booking.currency),
            70,
            553,
        );
        doc.fillColor("#c8d1dd").font("Helvetica").fontSize(8).text(
            "Fare estimate: INR " + Number(flight.price).toFixed(2),
            70,
            584,
        );
        doc.fillColor("#c8d1dd").font("Helvetica").fontSize(7).text("PAYMENT REFERENCE", 70, 612, {
            characterSpacing: 0.7,
        });
        doc.fillColor("#ffffff").font("Helvetica").fontSize(8).text(paymentReference, 177, 611, {
            width: 345,
            ellipsis: true,
        });

        doc.roundedRect(52, 667, contentWidth, 58, 8).fill("#fbf7ed");
        doc.fillColor("#5c6572").font("Helvetica").fontSize(8).text(
            "Test-mode payment only. No flight reservation was created.",
            68,
            691,
            { width: 459, align: "center" },
        );
        doc.moveTo(52, 758).lineTo(543, 758).lineWidth(0.7).strokeColor("#e0e6ed").stroke();
        doc.fillColor("#7c8796").font("Helvetica").fontSize(8).text("AB Journeys  |  Flight payment receipt", 52, 773);
        doc.text(new Date().toLocaleDateString("en-IN"), 440, 773, { width: 103, align: "right" });
        doc.end();
    });
}

async function razorpayRequest(endpoint, options) {
    const auth = Buffer.from(
        process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET,
    ).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/" + endpoint, {
        ...options,
        headers: {
            Authorization: "Basic " + auth,
            ...(options.headers || {}),
        },
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error?.description || "Razorpay test service unavailable.");
    }
    return data;
}

router.post("/demo/create-order", protect, async (req, res) => {
    let booking;
    try {
        if (!demoCheckoutEnabled()) {
            res.status(503).json({
                message: "Flight demo checkout requires Razorpay test keys. Live airfare payments are disabled.",
            });
            return;
        }

        const flight = flightForReceipt(req.body?.flight);
        const adults = Math.min(
            6,
            Math.max(1, Math.floor(Number(req.body.adults) || 1)),
        );
        if (!flight) {
            res.status(400).json({ message: "Choose a valid flight option." });
            return;
        }
        const currency = req.body?.currency === undefined ? "INR" : req.body.currency;
        if (typeof currency !== "string") {
            res.status(400).json({ message: "Choose a valid payment currency." });
            return;
        }
        const convertedPayment = await convertInr(flight.price, currency);

        booking = await Booking.create({
            user: req.user._id,
            kind: "flight",
            provider: "AB Journeys sandbox demo",
            name: req.user.name,
            email: req.user.email,
            destination: flight.to,
            details: {
                demoOnly: true,
                noTicketIssued: true,
                adults: adults,
                flight: flight,
                demoPaymentAmountMinor: convertedPayment.amountMinor,
                demoPaymentStatus: "pending",
            },
            status: "requested",
            total: convertedPayment.amount,
            currency: currency,
        });

        const order = await razorpayRequest("orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                amount: convertedPayment.amountMinor,
                currency: currency,
                receipt: "flight_demo_" + String(booking._id).slice(-20),
                notes: {
                    mode: "flight_demo_only",
                    bookingId: String(booking._id),
                    userId: String(req.user._id),
                },
            }),
        });

        booking.externalReference = order.id;
        await booking.save();

        res.status(201).json({
            order: order,
            keyId: process.env.RAZORPAY_KEY_ID,
            demoOnly: true,
        });
    }
    catch (error) {
        if (booking) {
            booking.status = "failed";
            try {
                await booking.save();
            }
            catch (saveError) {
                console.error("Could not mark failed flight demo order:", saveError.message);
            }
        }
        console.error("Flight demo order failed:", error.message);
        res.status(502).json({
            message: error.message || "Could not start the flight demo checkout.",
        });
    }
});

router.post("/demo/verify", protect, async (req, res) => {
    try {
        if (!demoCheckoutEnabled()) {
            res.status(503).json({
                message: "Flight demo checkout requires Razorpay test keys. Live airfare payments are disabled.",
            });
            return;
        }

        const {
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature,
        } = req.body;
        if (!orderId || !paymentId || !signature) {
            res.status(400).json({ message: "Test payment verification details are incomplete." });
            return;
        }

        const expected = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(orderId + "|" + paymentId)
            .digest("hex");
        if (
            Buffer.byteLength(expected) !== Buffer.byteLength(signature) ||
            !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
        ) {
            res.status(400).json({ message: "Test payment signature verification failed." });
            return;
        }

        const booking = await Booking.findOne({
            externalReference: orderId,
            user: req.user._id,
            kind: "flight",
        });
        if (!booking || !booking.details?.demoOnly) {
            res.status(404).json({ message: "Flight demo order was not found." });
            return;
        }

        const [order, payment] = await Promise.all([
            razorpayRequest("orders/" + encodeURIComponent(orderId), {}),
            razorpayRequest("payments/" + encodeURIComponent(paymentId), {}),
        ]);
        const expectedAmount = Number(booking.details.demoPaymentAmountMinor) ||
            Math.round(Number(booking.total) * 100);
        const expectedCurrency = booking.currency || "INR";
        if (
            order.status !== "paid" ||
            order.notes?.mode !== "flight_demo_only" ||
            String(order.notes?.bookingId) !== String(booking._id) ||
            String(order.notes?.userId) !== String(req.user._id) ||
            Number(order.amount) !== expectedAmount ||
            order.currency !== expectedCurrency ||
            payment.order_id !== orderId ||
            payment.status !== "captured" ||
            Number(payment.amount) !== expectedAmount ||
            payment.currency !== expectedCurrency
        ) {
            res.status(400).json({ message: "The Razorpay test payment could not be confirmed." });
            return;
        }

        booking.details = {
            ...booking.details,
            demoPaymentStatus: "paid",
            demoPaymentId: paymentId,
        };
        booking.markModified("details");
        await booking.save();

        const pdf = await makeDemoPdf(booking, paymentId);
        let emailSent = Boolean(booking.details.demoEmailSentAt);
        let emailMessage = emailSent ? "The flight payment receipt was already emailed to your account." : "";

        if (!emailSent) {
            try {
                emailSent = await sendHtmlMail(
                    booking.email,
                    "AB Journeys | Flight Payment Receipt",
                    "<p>Your test-mode payment was verified. No flight reservation was created.</p>",
                    "Your test-mode payment was verified. No flight reservation was created.",
                    [{
                        filename: "AB-Journeys-Flight-Payment-Receipt.pdf",
                        content: pdf,
                        contentType: "application/pdf",
                    }],
                );
                if (emailSent) {
                    booking.details = {
                        ...booking.details,
                        demoEmailSentAt: new Date(),
                    };
                    booking.markModified("details");
                    await booking.save();
                    emailMessage = "The flight payment receipt was emailed to your account.";
                } else {
                    emailMessage = "SMTP is not configured, so the payment receipt could not be emailed.";
                }
            }
            catch (mailError) {
                console.error("Flight demo email failed:", mailError.message);
                emailMessage = "The payment receipt was created, but email delivery failed.";
            }
        }

        res.json({
            message: "Test-mode payment verified. No flight reservation was created.",
            demoOnly: true,
            emailSent: emailSent,
            emailMessage: emailMessage,
            pdf: pdf.toString("base64"),
        });
    }
    catch (error) {
        console.error("Flight demo payment verification failed:", error.message);
        res.status(500).json({ message: "Could not verify the flight demo payment." });
    }
});

module.exports = router;

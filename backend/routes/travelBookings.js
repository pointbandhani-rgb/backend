// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/travelBookings.js
const express = require("express");
const crypto = require("crypto");
const path = require("path");
const PDFDocument = require("pdfkit");
const Booking = require("../models/Booking");
const { protect } = require("../middleware/auth");
const { sendHtmlMail } = require("../services/mailer");
const {
    convertInr,
    formatCurrencyAmount,
    getInrRate,
} = require("../services/currency");

const router = express.Router();
const testAmount = 100;
const trainDemoFarePerPassenger = {
    "Sleeper class": 350,
    "AC 3 Tier": 850,
    "AC 2 Tier": 1250,
};
const services = {
    hotel: "Hotel",
    train: "Train",
    bus: "Bus",
    rental: "Car rental",
    activity: "Activity",
    package: "Holiday package",
};

function testCheckoutEnabled() {
    return Boolean(
        process.env.RAZORPAY_KEY_ID &&
            process.env.RAZORPAY_KEY_ID.startsWith("rzp_test_") &&
            process.env.RAZORPAY_KEY_SECRET,
    );
}

function safeValue(value, maxLength) {
    return String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, maxLength);
}

function safeDetails(details) {
    if (!details || typeof details !== "object" || Array.isArray(details)) {
        return null;
    }

    const result = {};
    for (const [key, value] of Object.entries(details).slice(0, 16)) {
        if (
            ["name", "email", "phone", "countryCode"].includes(key) ||
            !/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)
        ) {
            continue;
        }
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            const safe = safeValue(value, 120);
            if (safe) result[key] = safe;
        }
    }

    return Object.keys(result).length ? result : null;
}

function paymentAmountFor(service, selection) {
    if (service !== "train") {
        return { amountPaise: testAmount };
    }

    const fare = trainDemoFarePerPassenger[selection.railClass];
    const passengers = Number(selection.passengers);
    if (!fare || !Number.isInteger(passengers) || passengers < 1 || passengers > 5) {
        return null;
    }

    return {
        amountPaise: fare * passengers * 100,
        farePerPassenger: fare,
        passengers: passengers,
    };
}

function makeReceiptPdf(booking, paymentId) {
    if (booking.kind === "train") {
        return makeTrainDemoPdf(booking, paymentId);
    }

    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margin: 52 });
        const chunks = [];
        const serviceName = services[booking.kind] || "Travel";
        const details = booking.details.selection || {};
        const fields = Object.entries(details).slice(0, 8);

        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        doc.rect(0, 0, 595, 132).fill("#10233f");
        doc.rect(0, 128, 595, 4).fill("#c8a45d");
        doc.image(path.join(__dirname, "../assets/logo-round.png"), 52, 28, {
            width: 70,
            height: 70,
        });
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(19).text("AB JOURNEYS", 137, 40);
        doc.fillColor("#d8e0eb").font("Helvetica").fontSize(8).text("TRAVEL, THOUGHTFULLY PLANNED", 138, 68, {
            characterSpacing: 1.1,
        });
        doc.roundedRect(410, 45, 133, 29, 8).lineWidth(1).strokeColor("#c8a45d").stroke();
        doc.fillColor("#f3d894").font("Helvetica-Bold").fontSize(8).text("PAYMENT RECEIPT", 410, 55, {
            width: 133,
            align: "center",
            characterSpacing: 0.6,
        });

        doc.fillColor("#b18c48").font("Helvetica-Bold").fontSize(8).text(serviceName.toUpperCase(), 52, 164, {
            characterSpacing: 1.1,
        });
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(23).text("Travel payment receipt", 52, 181);
        doc.fillColor("#718096").font("Helvetica-Bold").fontSize(7).text("RECEIPT REFERENCE", 52, 221, {
            characterSpacing: 0.7,
        });
        doc.fillColor("#34445a").font("Helvetica").fontSize(9).text(safeValue(booking._id, 40), 52, 234);
        doc.fillColor("#718096").font("Helvetica-Bold").fontSize(7).text("TRAVELER", 315, 221, {
            characterSpacing: 0.7,
        });
        doc.fillColor("#34445a").font("Helvetica").fontSize(9).text(safeValue(booking.name, 100), 315, 234, {
            width: 220,
            ellipsis: true,
        });

        doc.roundedRect(52, 267, 491, 239, 10).fillAndStroke("#f4f6f9", "#e0e6ed");
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(10).text("TRAVEL DETAILS", 70, 284, {
            characterSpacing: 0.7,
        });
        doc.fillColor("#6b7788").font("Helvetica").fontSize(8).text("Account: " + safeValue(booking.email, 120), 70, 302);

        const drawField = (label, value, x, y) => {
            const formattedLabel = label.replace(/([A-Z])/g, " $1").replace(/_/g, " ").toUpperCase();
            doc.fillColor("#7c8796").font("Helvetica-Bold").fontSize(7).text(formattedLabel, x, y, {
                width: 205,
                characterSpacing: 0.4,
            });
            doc.fillColor("#26394b").font("Helvetica").fontSize(9).text(safeValue(value, 80), x, y + 13, {
                width: 205,
                height: 13,
                ellipsis: true,
            });
        };
        fields.forEach(([label, value], index) => {
            const column = index % 2;
            const row = Math.floor(index / 2);
            drawField(label, value, column ? 315 : 70, 332 + row * 40);
        });

        doc.roundedRect(52, 530, 491, 110, 10).fill("#10233f");
        doc.fillColor("#d8e0eb").font("Helvetica-Bold").fontSize(7).text("TEST-MODE PAYMENT", 70, 548, {
            characterSpacing: 0.8,
        });
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(22).text(
            formatCurrencyAmount(booking.total, booking.currency),
            70,
            565,
        );
        doc.fillColor("#c8d1dd").font("Helvetica").fontSize(7).text("PAYMENT REFERENCE", 70, 610, {
            characterSpacing: 0.7,
        });
        doc.fillColor("#ffffff").font("Helvetica").fontSize(8).text(safeValue(paymentId, 100), 177, 609, {
            width: 345,
            ellipsis: true,
        });

        doc.roundedRect(52, 667, 491, 58, 8).fill("#fbf7ed");
        doc.fillColor("#5c6572").font("Helvetica").fontSize(8).text(
            "Test-mode payment only. No provider reservation was created.",
            68,
            691,
            { width: 459, align: "center" },
        );
        doc.moveTo(52, 758).lineTo(543, 758).lineWidth(0.7).strokeColor("#e0e6ed").stroke();
        doc.fillColor("#7c8796").font("Helvetica").fontSize(8).text("AB Journeys  |  Travel payment receipt", 52, 773);
        doc.text(new Date().toLocaleDateString("en-IN"), 440, 773, { width: 103, align: "right" });
        doc.end();
    });
}

function makeTrainDemoPdf(booking, paymentId) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margin: 52 });
        const chunks = [];
        const details = booking.details.selection || {};
        const demoReference = safeValue(
            booking.details.demoPnr || ("DEMO-" + safeValue(booking._id, 8).toUpperCase()),
            20,
        );
        const routeFrom = safeValue(details.routeFrom || "Not provided", 36);
        const routeTo = safeValue(details.routeTo || "Not provided", 36);
        const travelDate = safeValue(details.travelDate || "Not provided", 32);
        const railClass = safeValue(details.railClass || "Not selected", 50);
        const passengers = safeValue(details.passengers || "1", 12);
        const farePerPassenger = Number(booking.details.demoFarePerPassenger) || 0;
        const totalTestFare = Number(booking.total) || 0;

        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        doc.rect(0, 0, 595, 132).fill("#10233f");
        doc.rect(0, 128, 595, 4).fill("#c8a45d");
        doc.image(path.join(__dirname, "../assets/logo-round.png"), 52, 28, {
            width: 70,
            height: 70,
        });
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(19).text("AB JOURNEYS", 137, 40);
        doc.fillColor("#d8e0eb").font("Helvetica").fontSize(8).text("TRAIN JOURNEY RECEIPT", 138, 68, {
            characterSpacing: 1.1,
        });
        doc.roundedRect(397, 45, 146, 29, 8).lineWidth(1).strokeColor("#c8a45d").stroke();
        doc.fillColor("#f3d894").font("Helvetica-Bold").fontSize(7).text("DEMO COPY · TEST MODE", 397, 55, {
            width: 146,
            align: "center",
            characterSpacing: 0.4,
        });

        doc.fillColor("#b18c48").font("Helvetica-Bold").fontSize(8).text("SAMPLE RAIL ITINERARY", 52, 160, {
            characterSpacing: 1,
        });
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(22).text("Train journey details", 52, 178);

        doc.roundedRect(52, 216, 491, 114, 10).fillAndStroke("#f4f6f9", "#e0e6ed");
        doc.fillColor("#7c8796").font("Helvetica-Bold").fontSize(7).text("FROM", 70, 234, {
            characterSpacing: 0.8,
        });
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(16).text(routeFrom, 70, 250, {
            width: 175,
            ellipsis: true,
        });
        doc.fillColor("#7c8796").font("Helvetica-Bold").fontSize(7).text("TO", 350, 234, {
            characterSpacing: 0.8,
        });
        doc.fillColor("#10233f").font("Helvetica-Bold").fontSize(16).text(routeTo, 350, 250, {
            width: 175,
            ellipsis: true,
        });
        doc.moveTo(251, 265).lineTo(337, 265).lineWidth(1.5).strokeColor("#c8a45d").stroke();
        doc.circle(251, 265, 3).fill("#c8a45d");
        doc.circle(337, 265, 3).fill("#c8a45d");
        doc.fillColor("#718096").font("Helvetica").fontSize(7).text("TRAVEL DATE", 70, 294, {
            characterSpacing: 0.6,
        });
        doc.fillColor("#34445a").font("Helvetica-Bold").fontSize(9).text(travelDate, 145, 293, {
            width: 180,
        });

        doc.roundedRect(52, 348, 491, 90, 10).fill("#10233f");
        doc.fillColor("#d8e0eb").font("Helvetica-Bold").fontSize(7).text("DEMO PNR · INVALID / NOT ISSUED BY RAILWAYS", 70, 365, {
            characterSpacing: 0.4,
        });
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(22).text(demoReference, 70, 382);
        doc.roundedRect(405, 374, 117, 25, 7).fill("#263e60");
        doc.fillColor("#f3d894").font("Helvetica-Bold").fontSize(7).text("SAMPLE ONLY", 405, 383, {
            width: 117,
            align: "center",
            characterSpacing: 0.5,
        });

        doc.roundedRect(52, 456, 491, 108, 10).fillAndStroke("#ffffff", "#e0e6ed");
        const drawField = (label, value, x, y) => {
            doc.fillColor("#7c8796").font("Helvetica-Bold").fontSize(7).text(label.toUpperCase(), x, y, {
                characterSpacing: 0.5,
            });
            doc.fillColor("#26394b").font("Helvetica-Bold").fontSize(9).text(value, x, y + 13, {
                width: 205,
                height: 13,
                ellipsis: true,
            });
        };
        drawField("Class", railClass, 70, 475);
        drawField("Passengers", passengers, 315, 475);
        drawField("Traveler", safeValue(booking.name, 100), 70, 520);
        drawField("Account", safeValue(booking.email, 120), 315, 520);

        doc.roundedRect(52, 582, 491, 90, 10).fill("#10233f");
        doc.fillColor("#d8e0eb").font("Helvetica-Bold").fontSize(7).text("DEMO FARE · NOT AN OFFICIAL RAIL FARE", 70, 599, {
            characterSpacing: 0.7,
        });
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(16).text(
            formatCurrencyAmount(totalTestFare, booking.currency),
            70,
            615,
        );
        doc.fillColor("#c8d1dd").font("Helvetica").fontSize(7).text(
            "Base fare: INR " + farePerPassenger.toFixed(2) + " × " + passengers + " passenger(s)",
            70,
            641,
        );
        doc.fillColor("#c8d1dd").font("Helvetica").fontSize(7).text("TEST PAYMENT REFERENCE", 300, 601, {
            characterSpacing: 0.5,
        });
        doc.fillColor("#ffffff").font("Helvetica").fontSize(7).text(safeValue(paymentId, 100), 300, 616, {
            width: 223,
            height: 24,
            ellipsis: true,
        });

        doc.roundedRect(52, 692, 491, 54, 8).fill("#fbf7ed");
        doc.fillColor("#5c6572").font("Helvetica").fontSize(7).text(
            "Demo only: this sample PNR is invalid, no seat or reservation was issued, and the displayed fare is not official.",
            67,
            711,
            { width: 461, align: "center" },
        );
        doc.moveTo(52, 768).lineTo(543, 768).lineWidth(0.7).strokeColor("#e0e6ed").stroke();
        doc.fillColor("#7c8796").font("Helvetica").fontSize(8).text("AB Journeys  |  Train test receipt", 52, 781);
        doc.text(new Date().toLocaleDateString("en-IN"), 440, 781, { width: 103, align: "right" });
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

router.get("/exchange-rate/:currency", async (req, res) => {
    try {
        const rate = await getInrRate(req.params.currency);
        res.json({ currency: req.params.currency, rate: rate });
    }
    catch (error) {
        res.status(503).json({
            message: error.message || "Currency conversion is unavailable.",
        });
    }
});

router.post("/demo/create-order", protect, async (req, res) => {
    let booking;
    try {
        if (!testCheckoutEnabled()) {
            res.status(503).json({
                message: "Travel test checkout requires Razorpay test keys. Live provider bookings are disabled.",
            });
            return;
        }

        const service = req.body?.service;
        const selection = safeDetails(req.body?.selection);
        if (!services[service] || !selection) {
            res.status(400).json({ message: "Choose a supported travel option." });
            return;
        }
        const payment = paymentAmountFor(service, selection);
        if (!payment) {
            res.status(400).json({ message: "Choose a supported train class and passenger count." });
            return;
        }
        const currency = req.body?.currency === undefined ? "INR" : req.body.currency;
        if (typeof currency !== "string") {
            res.status(400).json({ message: "Choose a valid payment currency." });
            return;
        }
        const convertedPayment = await convertInr(payment.amountPaise / 100, currency);
        const demoPnr = service === "train"
            ? String(crypto.randomInt(1000000000, 10000000000))
            : "";

        booking = await Booking.create({
            user: req.user._id,
            kind: service,
            provider: "AB Journeys test checkout",
            name: req.user.name,
            email: req.user.email,
            destination: safeValue(selection.destination || selection.to || selection.propertyName, 120) || "Not specified",
            details: {
                testOnly: true,
                noProviderBooking: true,
                selection: selection,
                testAmountSubunits: convertedPayment.amountMinor,
                ...(service === "train"
                    ? {
                          demoPnr: demoPnr,
                          demoFarePerPassenger: payment.farePerPassenger,
                      }
                    : {}),
                testPaymentStatus: "pending",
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
                receipt: "travel_test_" + String(booking._id).slice(-20),
                notes: {
                    mode: "travel_test_only",
                    bookingId: String(booking._id),
                    userId: String(req.user._id),
                    service: service,
                },
            }),
        });

        booking.externalReference = order.id;
        await booking.save();
        res.status(201).json({
            order: order,
            keyId: process.env.RAZORPAY_KEY_ID,
            testOnly: true,
            testAmount: convertedPayment.amount,
        });
    }
    catch (error) {
        if (booking) {
            booking.status = "failed";
            try {
                await booking.save();
            }
            catch (saveError) {
                console.error("Could not mark travel test order failed:", saveError.message);
            }
        }
        console.error("Travel test order failed:", error.message);
        res.status(502).json({
            message: error.message || "Could not start the travel test checkout.",
        });
    }
});

router.post("/demo/verify", protect, async (req, res) => {
    try {
        if (!testCheckoutEnabled()) {
            res.status(503).json({
                message: "Travel test checkout requires Razorpay test keys. Live provider bookings are disabled.",
            });
            return;
        }

        const {
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature,
        } = req.body || {};
        if (
            typeof orderId !== "string" ||
            typeof paymentId !== "string" ||
            typeof signature !== "string" ||
            !orderId ||
            !paymentId ||
            !signature
        ) {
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
            kind: { $in: Object.keys(services) },
        });
        if (!booking || !booking.details?.testOnly) {
            res.status(404).json({ message: "Travel test order was not found." });
            return;
        }
        const expectedAmount = Number(booking.details.testAmountSubunits) ||
            Number(booking.details.testAmountPaise) ||
            Math.round(Number(booking.total) * 100);
        const expectedCurrency = booking.currency || "INR";

        const [order, payment] = await Promise.all([
            razorpayRequest("orders/" + encodeURIComponent(orderId), {}),
            razorpayRequest("payments/" + encodeURIComponent(paymentId), {}),
        ]);
        if (
            order.status !== "paid" ||
            order.notes?.mode !== "travel_test_only" ||
            String(order.notes?.bookingId) !== String(booking._id) ||
            String(order.notes?.userId) !== String(req.user._id) ||
            order.notes?.service !== booking.kind ||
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
            ...(booking.kind === "train" && !booking.details.demoPnr
                ? { demoPnr: String(crypto.randomInt(1000000000, 10000000000)) }
                : {}),
            testPaymentStatus: "paid",
            testPaymentId: paymentId,
        };
        booking.markModified("details");
        await booking.save();

        const pdf = await makeReceiptPdf(booking, paymentId);
        let emailSent = Boolean(booking.details.testEmailSentAt);
        let emailMessage = emailSent ? "The travel payment receipt was already emailed to your account." : "";
        if (!emailSent) {
            try {
                const trainDemo = booking.kind === "train";
                const emailHtml = trainDemo
                    ? "<p>Your train demo payment was verified. Sample PNR: <strong>" +
                      safeValue(booking.details.demoPnr, 20) +
                      "</strong> (invalid for travel). Demo fare paid: " +
                      formatCurrencyAmount(booking.total, booking.currency) +
                      ". This illustrative amount is not an official fare and no train reservation was created.</p>"
                    : "<p>Your test-mode payment was verified. The attached receipt confirms a test transaction only; no provider reservation was created.</p>";
                const emailText = trainDemo
                    ? "Your train demo payment was verified. Sample PNR: " +
                      safeValue(booking.details.demoPnr, 20) +
                      " (invalid for travel). Demo fare paid: " +
                      formatCurrencyAmount(booking.total, booking.currency) +
                      ". This illustrative amount is not an official fare and no train reservation was created."
                    : "Your test-mode payment was verified. The attached receipt confirms a test transaction only; no provider reservation was created.";
                emailSent = await sendHtmlMail(
                    booking.email,
                    trainDemo
                        ? "AB Journeys | Train Demo Itinerary"
                        : "AB Journeys | " + services[booking.kind] + " Test Payment Receipt",
                    emailHtml,
                    emailText,
                    [{
                        filename: trainDemo
                            ? "AB-Journeys-Train-Demo-Receipt.pdf"
                            : "AB-Journeys-" + booking.kind + "-Payment-Receipt.pdf",
                        content: pdf,
                        contentType: "application/pdf",
                    }],
                );
                if (emailSent) {
                    booking.details = {
                        ...booking.details,
                        testEmailSentAt: new Date(),
                    };
                    booking.markModified("details");
                    await booking.save();
                    emailMessage = "The travel payment receipt was emailed to your account.";
                } else {
                    emailMessage = "SMTP is not configured, so the payment receipt could not be emailed.";
                }
            }
            catch (mailError) {
                console.error("Travel test payment email failed:", mailError.message);
                emailMessage = "The payment receipt was created, but email delivery failed.";
            }
        }

        res.json({
            message: booking.kind === "train"
                ? "Train demo receipt generated. The demo PNR is invalid and no train reservation was created."
                : "Test-mode payment verified. No provider reservation was created.",
            testOnly: true,
            emailSent: emailSent,
            emailMessage: emailMessage,
            pdf: pdf.toString("base64"),
        });
    }
    catch (error) {
        console.error("Travel test payment verification failed:", error.message);
        res.status(500).json({ message: "Could not verify the travel test payment." });
    }
});

module.exports = router;

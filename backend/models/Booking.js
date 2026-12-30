// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/Booking.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        },
        kind: {
            type: String,
            enum: ["flight", "hotel", "activity", "bus", "train", "rental", "package", "custom"],
            default: "custom"
        },
        provider: String,
        externalReference: String,
        name: String,
        email: String,
        destination: String,
        details: {
            type: Object,
            default: {}
        },
        status: {
            type: String,
            enum: ["requested", "pending_provider", "confirmed", "cancelled", "failed"],
            default: "requested"
        },
        total: Number,
        currency: String
    },
    { timestamps: true }
);

module.exports = mongoose.model("Booking", schema);

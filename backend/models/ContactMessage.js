// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/ContactMessage.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
    {
        name: {
            type: String,
            default: ""
        },
        email: {
            type: String,
            required: true
        },
        phone: {
            type: String,
            default: ""
        },
        countryCode: {
            type: String,
            default: ""
        },
        message: {
            type: String,
            required: true
        },
        status: {
            type: String,
            enum: ["new", "read", "replied", "archived"],
            default: "new"
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("ContactMessage", schema);

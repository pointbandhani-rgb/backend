// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/User.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: true
        },
        phone: {
            type: String,
            default: "",
            trim: true
        },
        countryCode: {
            type: String,
            default: ""
        },
        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user"
        },
        status: {
            type: String,
            enum: ["active", "blocked"],
            default: "active"
        },
        avatar: {
            type: String,
            default: ""
        },
        preferredLanguage: {
            type: String,
            default: "en"
        },
        preferredCurrency: {
            type: String,
            default: "INR"
        },
        travelPreferences: {
            type: Object,
            default: {}
        },
        subscription: {
            type: Object,
            default: { plan: "free", status: "inactive" }
        },
        lastLogin: Date
    },
    { timestamps: true }
);

module.exports = mongoose.model("User", schema);

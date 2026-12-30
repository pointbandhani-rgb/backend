const mongoose = require("mongoose");

const schema = new mongoose.Schema(
    {
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
        },
        phone: {
            type: String,
            default: "",
            trim: true,
            maxlength: 30,
        },
        jobTitle: {
            type: String,
            default: "",
            trim: true,
            maxlength: 80,
        },
        location: {
            type: String,
            default: "",
            trim: true,
            maxlength: 120,
        },
        bio: {
            type: String,
            default: "",
            trim: true,
            maxlength: 500,
        },
        avatar: {
            type: String,
            default: "",
            maxlength: 600000,
        },
    },
    { timestamps: true },
);

module.exports = mongoose.model("AdminProfile", schema);

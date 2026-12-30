// Backend / Express API | PROJECT COMMENT: Is file mein server-side logic, database ya external service handling rakha gaya hai. | Location: backend/server.js
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const http = require("http");
const { Server } = require("socket.io");
const connectDB = require("./config/db");

const app = express();
const server = http.createServer(app);

const allowedOrigins = String(process.env.CLIENT_URL || "http://localhost:3000,http://localhost:3001")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true
    }
});

// Group travel chat
io.on("connection", socket => {
    socket.on("join-group", room => {
        if (typeof room === "string" && room.length < 40) {
            socket.join("voyagex-" + room.replace(/[^a-zA-Z0-9_-]/g, ""));
        }
    });

    socket.on("group-message", payload => {
        if (payload && typeof payload.room === "string" && typeof payload.text === "string") {
            const room = payload.room.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);

            const message = {
                text: payload.text.slice(0, 1000),
                name: String(payload.name || "Traveler").slice(0, 40),
                sentAt: new Date().toISOString()
            };

            io.to("voyagex-" + room).emit("group-message", message);
        }
    });
});

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));
app.use(express.json({ limit: "8mb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
    res.json({
        service: "AB Journeys API",
        status: "ok"
    });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/ai", require("./routes/ai"));
app.use("/api/trips", require("./routes/trips"));
app.use("/api/expenses", require("./routes/expenses"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/public", require("./routes/public"));
app.use("/api/tools", require("./routes/tools"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api/flight-bookings", require("./routes/flightBookings"));
app.use("/api/travel-bookings", require("./routes/travelBookings"));
app.use("/api/bookings", require("./routes/bookingDocuments"));
app.use("/api/rag", require("./routes/rag"));
app.use("/api/serp", require("./routes/serp"));
app.use("/api/lens", require("./routes/lens"));

app.use((req, res) => {
    res.status(404).json({ message: "API route not found." });
});

const port = process.env.PORT || 5000;

connectDB()
    .then(() => {
        server.listen(port, () => {
            console.log("AB Journeys API listening on " + port);
        });
    })
    .catch(error => {
        console.log("Database connection failed: " + error.message);
        process.exit(1);
    });

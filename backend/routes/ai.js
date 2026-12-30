// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/ai.js
const express = require("express");
const { askVision } = require("../services/vision");
const { askAI } = require("../services/aiProvider");
const { optionalProtect } = require("../middleware/auth");
const router = express.Router();
router.post("/chat", optionalProtect, async (req, res) => {
    try {
        const messages = req.body.messages;
        if (!Array.isArray(messages) || messages.length === 0) {
            res.status(400).json({ message: "Send a conversation message." });
            return;
        }
        const safe = messages
            .slice(-12)
            .map((item) => ({
                role: item.role === "assistant" ? "assistant" : "user",
                content: String(item.content || "").slice(0, 6000),
            }));
        const userName = req.user && String(req.user.name || "").trim();
        const personalization = userName
            ? " The authenticated user's saved name is " +
              JSON.stringify(userName.slice(0, 80)) +
              ". Address them by their first name naturally. Greet them by name on the first assistant reply in a new conversation, and do not repeat the greeting in every reply."
            : " If the user shares their name in the conversation, remember and use it naturally in later replies.";
        const result = await askAI(
            safe,
            "You are AB Journeys, a careful global travel assistant. Be practical, ask for missing details, distinguish estimates from verified facts, never invent live flights, hotel availability, GPS, weather, visa rules or emergency numbers. For safety, recommend official sources." +
                personalization,
        );
        res.json(result);
    }

    catch (error) {
        res.status(error.status || 500).json({
            message: "The AI assistant is temporarily unavailable.",
        });
    }
});
router.post("/plan", async (req, res) => {
    try {
        const f = req.body;
        if (!f.destination || !f.origin || !f.dates || !f.budget) {
            res.status(400).json({
                message: "Origin, destination, dates and budget are required.",
            });
            return;
        }
        const prompt =
            "Create a realistic draft itinerary from " +
            JSON.stringify(f) +
            ". Include day-by-day schedule, estimated expense categories, transport considerations, accommodation style, food ideas, packing checklist and assumptions. Do not claim live availability, exact prices, current rules or verified routes. Label costs as estimates and ask the user to verify.";
        const result = await askAI(
            [{ role: "user", content: prompt }],
            "You are a meticulous travel planner. Produce a clear, useful itinerary. Avoid fabricating provider data, schedules, route times or official entry requirements.",
        );
        res.json({ itinerary: result.answer, aiConfigured: result.configured });
    }

    catch (error) {
        res.status(error.status || 500).json({
            message: "Could not generate the itinerary.",
        });
    }
});
router.post("/translate", async (req, res) => {
    try {
        const { text, source, target } = req.body;
        if (!text || !target) {
            res.status(400).json({
                message: "Text and target language are required.",
            });
            return;
        }
        const result = await askAI(
            [
                {
                    role: "user",
                    content:
                        "Translate this text from " +
                        (source || "auto-detected language") +
                        " to " +
                        target +
                        ". Return translation first, then a short pronunciation hint if useful. Text: " +
                        String(text).slice(0, 4000),
                },
            ],
            "You are a precise multilingual travel translator. Preserve meaning, names and tone. Mention ambiguity instead of guessing.",
        );
        res.json({
            translation: result.answer,
            aiConfigured: result.configured,
        });
    }

    catch (error) {
        res.status(error.status || 500).json({
            message: "Translation unavailable.",
        });
    }
});

router.post("/vision", async (req, res) => {
    try {
        const { image, prompt } = req.body;

        if (!image || !String(image).startsWith("data:image/")) {
            res.status(400).json({ message: "Upload a valid image." });
            return;
        }

        if (!process.env.GROQ_API_KEY) {
            res.status(503).json({
                message: "Add GROQ_API_KEY in backend/.env to enable photo analysis.",
            });
            return;
        }

        const text = String(
            prompt ||
                "Describe this travel photo. Identify possible landmark, visible text, food or context. State uncertainty and do not claim exact location without evidence.",
        );

        const result = await askVision(image, text);

        res.json({
            answer: result.answer || "No description returned.",
            model: result.model,
        });
    }

    catch (error) {
        res.status(error.status || 502).json({
            message: error.message || "Image analysis is temporarily unavailable.",
        });
    }
});

module.exports = router;

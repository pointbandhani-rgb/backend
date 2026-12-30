// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/lens.js
const express = require("express");
const { askVision } = require("../services/vision");
const { serp, isConfigured } = require("../services/serpApi");

const router = express.Router();

const PROMPT =
    "You are a travel photo expert, similar to Google Lens. Look at the photo and reply ONLY with one JSON object, no extra text. " +
    "Keys: " +
    "\"name\" (best guess name of the landmark, place, dish or object, with city and country if you can tell), " +
    "\"category\" (landmark, monument, temple, nature, food, sign, hotel, street, other), " +
    "\"confidence\" (high, medium or low), " +
    "\"summary\" (2 to 3 simple sentences about what it is), " +
    "\"history\" (short history or background, empty text if unknown), " +
    "\"highlights\" (array of 3 to 5 short facts), " +
    "\"visitorTips\" (array of 3 short tips for visitors, such as best time, ticket, dress code), " +
    "\"signText\" (any readable text in the photo, empty text if none), " +
    "\"searchQuery\" (a short Google search text for this place). " +
    "If you are not sure, say so in summary and give confidence low. Do not invent exact GPS location.";

// Reply me se JSON nikalta hai
function readJson(text) {
    try {
        const start = text.indexOf("{");
        const end = text.lastIndexOf("}");

        if (start === -1 || end === -1) {
            return null;
        }

        return JSON.parse(text.slice(start, end + 1));
    }
    catch (error) {
        return null;
    }
}

function listOf(value) {
    if (Array.isArray(value)) {
        return value.map((item) => String(item)).slice(0, 6);
    }

    return [];
}

function mapPlaces(data) {
    let results = data.local_results || [];

    if (results.length === 0 && data.place_results) {
        results = [data.place_results];
    }

    return results.slice(0, 8).map((place) => {
        return {
            title: place.title,
            rating: place.rating,
            reviews: place.reviews,
            address: place.address,
            type: place.type,
            thumbnail: place.thumbnail,
            lat: place.gps_coordinates && place.gps_coordinates.latitude,
            lng: place.gps_coordinates && place.gps_coordinates.longitude
        };
    });
}

// POST /api/lens/scan   body: { image: "data:image/jpeg;base64,..." }
router.post("/scan", async (req, res) => {
    try {
        const image = req.body.image;

        if (!image || !String(image).startsWith("data:image/")) {
            res.status(400).json({ message: "Upload or capture a valid photo." });
            return;
        }

        if (!process.env.GROQ_API_KEY) {
            res.status(503).json({ message: "Add GROQ_API_KEY in backend/.env to identify photos." });
            return;
        }

        // 1. AI photo ko pehchanta hai
        const vision = await askVision(image, PROMPT);
        const parsed = readJson(vision.answer);

        const identity = {
            name: (parsed && parsed.name) || "Unknown place",
            category: (parsed && parsed.category) || "other",
            confidence: (parsed && parsed.confidence) || "low",
            summary: (parsed && parsed.summary) || vision.answer,
            history: (parsed && parsed.history) || "",
            highlights: parsed ? listOf(parsed.highlights) : [],
            visitorTips: parsed ? listOf(parsed.visitorTips) : [],
            signText: (parsed && parsed.signText) || "",
            searchQuery: (parsed && (parsed.searchQuery || parsed.name)) || ""
        };

        // 2. Google (SerpApi) se aas-paas ki jaankari
        const extra = {
            configured: isConfigured(),
            knowledge: null,
            webResults: [],
            attractions: [],
            restaurants: [],
            hotels: []
        };

        const known = identity.name !== "Unknown place" && identity.confidence !== "low";
        const searchText = identity.searchQuery || identity.name;

        if (extra.configured && searchText && identity.category !== "other") {
            try {
                const info = await serp("google", { q: searchText, hl: "en", gl: "in" }, 24 * 3600);
                const graph = info.knowledge_graph || null;

                if (graph) {
                    extra.knowledge = {
                        title: graph.title,
                        type: graph.type,
                        description: graph.description,
                        website: graph.website,
                        images: (graph.header_images || []).slice(0, 3).map((item) => item.image)
                    };
                }

                extra.webResults = (info.organic_results || []).slice(0, 4).map((item) => {
                    return { title: item.title, link: item.link, snippet: item.snippet };
                });
            }
            catch (error) {
                console.log("Lens info failed: " + error.message);
            }

            try {
                const places = await serp("google_maps", { type: "search", q: "tourist attractions near " + searchText, hl: "en", gl: "in" }, 6 * 3600);
                extra.attractions = mapPlaces(places);
            }
            catch (error) {
                console.log("Lens attractions failed: " + error.message);
            }

            try {
                const food = await serp("google_maps", { type: "search", q: "restaurants near " + searchText, hl: "en", gl: "in" }, 6 * 3600);
                extra.restaurants = mapPlaces(food);
            }
            catch (error) {
                console.log("Lens restaurants failed: " + error.message);
            }

            try {
                const stays = await serp("google_maps", { type: "search", q: "hotels near " + searchText, hl: "en", gl: "in" }, 6 * 3600);
                extra.hotels = mapPlaces(stays);
            }
            catch (error) {
                console.log("Lens hotels failed: " + error.message);
            }
        }

        res.json({
            identity: identity,
            extra: extra,
            known: known,
            model: vision.model
        });
    }
    catch (error) {
        res.status(error.status || 502).json({
            message: error.message || "Photo analysis is temporarily unavailable."
        });
    }
});

module.exports = router;

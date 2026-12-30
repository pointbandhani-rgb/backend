// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/serp.js
// SerpApi routes: /api/serp/*
// Flights, deals, hotels (+photos, reviews, autocomplete), maps places, directions,
// images, Google Lens, destination info, events.

const express = require("express");
const { serp, SerpError, isConfigured } = require("../services/serpApi");

const router = express.Router();

const MIN = 60;
const HOUR = 3600;
const DAY = 86400;

const IATA = /^[A-Z]{3}(,[A-Z]{3})*$/;
const KGMID = /^\/[mg]\/[A-Za-z0-9_]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// ---------- simple rate limit (SerpApi credits bachane ke liye) ----------
const hits = new Map();

function rateLimit(req, res, next) {
    const ip = req.ip || "unknown";
    const now = Date.now();
    const entry = hits.get(ip);

    if (!entry || entry.reset < now) {
        hits.set(ip, { count: 1, reset: now + 60000 });
        return next();
    }

    entry.count += 1;

    if (entry.count > 90) {
        return res.status(429).json({ message: "Too many searches. Please wait a minute." });
    }

    next();
}

router.use(rateLimit);

// ---------- helpers ----------
function text(value, max) {
    return String(value === undefined || value === null ? "" : value).trim().slice(0, max || 120);
}

function bad(message) {
    return new SerpError(message, 400, true);
}

function airportCode(value, label) {
    const code = text(value, 40).toUpperCase();
    if (!IATA.test(code) && !KGMID.test(text(value, 40))) {
        throw bad(label + " must be a 3-letter airport code like DEL.");
    }
    return KGMID.test(text(value, 40)) ? text(value, 40) : code;
}

function dateValue(value, label) {
    const date = text(value, 10);
    if (!DATE.test(date)) {
        throw bad(label + " must be in YYYY-MM-DD format.");
    }
    return date;
}

function wrap(handler) {
    return async (req, res) => {
        try {
            const result = await handler(req);
            res.json({ configured: true, ...result });
        }

        catch (error) {
            if (error instanceof SerpError) {
                res.status(error.status).json({ configured: error.configured, message: error.message });
                return;
            }
            console.log("SerpApi route error: " + error.message);
            res.status(500).json({ configured: true, message: "Could not load travel data right now." });
        }
    };
}

function formatSeconds(seconds) {
    const total = Number(seconds);
    if (!total || total < 0) return "";
    const hours = Math.floor(total / 3600);
    const minutes = Math.round((total % 3600) / 60);
    if (hours && minutes) return hours + " hr " + minutes + " min";
    if (hours) return hours + " hr";
    return minutes + " min";
}

function formatMeters(meters) {
    const value = Number(meters);
    if (!value || value < 0) return "";
    if (value < 1000) return Math.round(value) + " m";
    return (value / 1000).toFixed(value < 10000 ? 1 : 0) + " km";
}

// ---------- status ----------
router.get("/status", (req, res) => {
    res.json({ configured: isConfigured() });
});

// ---------- 1. Flight autocomplete ----------
router.get("/flight-autocomplete", wrap(async (req) => {
    const q = text(req.query.q, 60);
    if (q.length < 2) return { suggestions: [] };

    const data = await serp("google_flights_autocomplete", { q, hl: "en", gl: "in" }, DAY);

    const suggestions = (data.suggestions || []).slice(0, 8).map(item => ({
        name: item.name,
        type: item.type,
        description: item.description,
        id: item.id,
        airports: (item.airports || []).slice(0, 6).map(airport => ({
            code: airport.id,
            name: airport.name,
            city: airport.city
        }))
    }));

    return { suggestions };
}));

// ---------- 2. Flight search ----------
function mapItinerary(item) {
    return {
        price: item.price,
        type: item.type,
        totalDuration: item.total_duration,
        airlineLogo: item.airline_logo,
        carbon: item.carbon_emissions ? item.carbon_emissions.this_flight : null,
        legs: (item.flights || []).map(leg => ({
            airline: leg.airline,
            logo: leg.airline_logo,
            flightNumber: leg.flight_number,
            from: leg.departure_airport && leg.departure_airport.id,
            fromName: leg.departure_airport && leg.departure_airport.name,
            depTime: leg.departure_airport && leg.departure_airport.time,
            to: leg.arrival_airport && leg.arrival_airport.id,
            toName: leg.arrival_airport && leg.arrival_airport.name,
            arrTime: leg.arrival_airport && leg.arrival_airport.time,
            duration: leg.duration,
            travelClass: leg.travel_class,
            airplane: leg.airplane,
            overnight: Boolean(leg.overnight)
        })),
        layovers: (item.layovers || []).map(layover => ({
            name: layover.name,
            id: layover.id,
            duration: layover.duration,
            overnight: Boolean(layover.overnight)
        }))
    };
}

router.get("/flights", wrap(async (req) => {
    const from = airportCode(req.query.from, "From");
    const to = airportCode(req.query.to, "To");
    const date = dateValue(req.query.date, "Departure date");
    const returnDate = req.query.returnDate ? dateValue(req.query.returnDate, "Return date") : "";
    const adults = Math.min(9, Math.max(1, parseInt(req.query.adults, 10) || 1));
    const cabin = ["1", "2", "3", "4"].includes(String(req.query.cabin)) ? String(req.query.cabin) : "1";

    const data = await serp("google_flights", {
        departure_id: from,
        arrival_id: to,
        outbound_date: date,
        return_date: returnDate,
        type: returnDate ? 1 : 2,
        adults,
        travel_class: cabin,
        currency: "INR",
        hl: "en",
        gl: "in"
    }, 10 * MIN);

    const insights = data.price_insights || {};

    return {
        best: (data.best_flights || []).map(mapItinerary),
        other: (data.other_flights || []).slice(0, 15).map(mapItinerary),
        priceInsights: data.price_insights ? {
            lowest: insights.lowest_price,
            level: insights.price_level,
            typical: insights.typical_price_range
        } : null,
        googleFlightsUrl: data.search_metadata && data.search_metadata.google_flights_url
    };
}));

// ---------- 3. Flight deals ----------
router.get("/flight-deals", wrap(async (req) => {
    const from = airportCode(req.query.from || "DEL", "From");

    const data = await serp("google_flights_deals", { departure_id: from, currency: "INR", hl: "en" }, 6 * HOUR);

    const currency = (data.search_parameters && data.search_parameters.currency) || "USD";

    const deals = (data.deals || []).slice(0, 12).map(deal => ({
        id: deal.destination_id,
        name: deal.name,
        country: deal.country,
        price: deal.price,
        averagePrice: deal.average_price,
        discount: deal.discount_percentage,
        outbound: deal.outbound_date,
        returnDate: deal.return_date,
        from: deal.departure_airport_code,
        to: deal.arrival_airport_code,
        duration: deal.flight_duration,
        stops: deal.stops,
        airline: deal.airline,
        thumbnail: deal.thumbnail,
        highlights: deal.highlights,
        description: deal.description,
        link: deal.flight_link
    }));

    return { currency, deals };
}));

// ---------- 4. Hotel autocomplete ----------
router.get("/hotel-autocomplete", wrap(async (req) => {
    const q = text(req.query.q, 60);
    if (q.length < 2) return { suggestions: [] };

    const data = await serp("google_hotels_autocomplete", { q, hl: "en", gl: "in" }, DAY);

    const suggestions = (data.suggestions || []).slice(0, 8).map(item => ({
        value: item.value,
        type: item.type,
        location: item.location,
        thumbnail: item.thumbnail,
        propertyToken: item.property_token
    }));

    return { suggestions };
}));

// ---------- 5. Hotel search ----------
router.get("/hotels", wrap(async (req) => {
    const q = text(req.query.q, 100);
    if (!q) throw bad("Enter a city or hotel name.");

    const checkIn = dateValue(req.query.checkIn, "Check-in date");
    const checkOut = dateValue(req.query.checkOut, "Check-out date");
    const adults = Math.min(10, Math.max(1, parseInt(req.query.adults, 10) || 2));
    const sortMap = { price: 3, rating: 8, relevance: "" };
    const sort = sortMap[String(req.query.sort)] || "";

    const data = await serp("google_hotels", {
        q,
        check_in_date: checkIn,
        check_out_date: checkOut,
        adults,
        sort_by: sort,
        currency: "INR",
        gl: "in",
        hl: "en"
    }, 30 * MIN);

    const properties = (data.properties || []).slice(0, 20).map(item => ({
        token: item.property_token,
        name: item.name,
        type: item.type,
        description: item.description,
        link: item.link,
        rating: item.overall_rating,
        reviews: item.reviews,
        hotelClass: item.extracted_hotel_class,
        rate: item.rate_per_night && item.rate_per_night.lowest,
        total: item.total_rate && item.total_rate.lowest,
        lat: item.gps_coordinates && item.gps_coordinates.latitude,
        lng: item.gps_coordinates && item.gps_coordinates.longitude,
        image: item.images && item.images[0] ? (item.images[0].original_image || item.images[0].thumbnail) : null,
        thumbnail: item.images && item.images[0] ? item.images[0].thumbnail : null,
        amenities: (item.amenities || []).slice(0, 8),
        checkInTime: item.check_in_time,
        checkOutTime: item.check_out_time
    }));

    return { properties };
}));

// ---------- 6. Hotel photos ----------
router.get("/hotel-photos", wrap(async (req) => {
    const token = text(req.query.token, 200);
    if (!token) throw bad("Hotel token is required.");

    const data = await serp("google_hotels_photos", { property_token: token, hl: "en" }, DAY);

    let photos = [];

    (data.sections || []).forEach(section => {
        photos = photos.concat(section.photos || []);
    });

    if (photos.length === 0 && Array.isArray(data.photos)) {
        photos = data.photos;
    }

    return {
        photos: photos.slice(0, 30).map(photo => ({
            thumb: photo.thumbnail_url || photo.thumbnail,
            full: photo.photo_url || photo.image,
            alt: photo.alt
        }))
    };
}));

// ---------- 7. Hotel reviews ----------
router.get("/hotel-reviews", wrap(async (req) => {
    const token = text(req.query.token, 200);
    if (!token) throw bad("Hotel token is required.");

    const data = await serp("google_hotels_reviews", { property_token: token, hl: "en" }, DAY);

    return {
        reviews: (data.reviews || []).slice(0, 15).map(review => ({
            name: review.user && review.user.name,
            avatar: review.user && review.user.thumbnail,
            rating: review.rating,
            date: review.date,
            text: review.snippet
        }))
    };
}));

// ---------- 8, 9, 10. Maps: restaurants, tourist places, nearby hotels ----------
router.get("/places", wrap(async (req) => {
    const kindMap = {
        restaurants: "restaurants",
        attractions: "tourist attractions",
        hotels: "hotels"
    };

    const kind = kindMap[String(req.query.kind)];
    if (!kind) throw bad("kind must be restaurants, attractions or hotels.");

    const city = text(req.query.city, 100);
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

    if (!city && !hasCoords) throw bad("Enter a city or allow your location.");

    const data = await serp("google_maps", {
        type: "search",
        q: hasCoords ? kind : kind + " in " + city,
        ll: hasCoords ? "@" + lat + "," + lng + ",14z" : "",
        hl: "en",
        gl: "in"
    }, 6 * HOUR);

    let results = data.local_results || [];

    if (results.length === 0 && data.place_results) {
        results = [data.place_results];
    }

    return {
        places: results.slice(0, 20).map(place => ({
            title: place.title,
            rating: place.rating,
            reviews: place.reviews,
            address: place.address,
            type: place.type,
            price: place.price,
            phone: place.phone,
            thumbnail: place.thumbnail,
            placeId: place.place_id,
            lat: place.gps_coordinates && place.gps_coordinates.latitude,
            lng: place.gps_coordinates && place.gps_coordinates.longitude,
            open: typeof place.hours === "string" ? place.hours : (place.open_state || "")
        }))
    };
}));

// ---------- 11. Directions ----------
router.get("/directions", wrap(async (req) => {
    const from = text(req.query.from, 150);
    const to = text(req.query.to, 150);
    if (!from || !to) throw bad("Enter both start and destination.");

    const modeMap = { best: 6, driving: 0, cycling: 1, walking: 2, transit: 3, flight: 9 };
    const mode = modeMap[String(req.query.mode)] !== undefined ? modeMap[String(req.query.mode)] : 6;

    const data = await serp("google_maps_directions", {
        start_addr: from,
        end_addr: to,
        travel_mode: mode,
        hl: "en"
    }, HOUR);

    const routes = (data.directions || []).slice(0, 5).map(route => ({
        mode: route.travel_mode,
        via: route.via,
        distance: route.formatted_distance || formatMeters(route.distance),
        duration: route.formatted_duration || formatSeconds(route.duration),
        steps: (route.trips || []).slice(0, 12).map(trip => ({
            title: trip.title,
            mode: trip.travel_mode,
            distance: formatMeters(trip.distance),
            duration: formatSeconds(trip.duration),
            details: (trip.details || []).slice(0, 40).map(detail => {
                return typeof detail === "string" ? detail : (detail.title || detail.action || "");
            }).filter(Boolean)
        }))
    }));

    return { routes };
}));

// ---------- 12. Destination images ----------
router.get("/images", wrap(async (req) => {
    const q = text(req.query.q, 100);
    if (!q) throw bad("Enter what to search.");
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 12));

    const data = await serp("google_images", { q, hl: "en", gl: "in" }, 7 * DAY);

    return {
        images: (data.images_results || []).slice(0, limit).map(image => ({
            title: image.title,
            thumbnail: image.thumbnail,
            original: image.original,
            source: image.source,
            link: image.link
        }))
    };
}));

// ---------- 13. Landmark recognition (Google Lens) ----------
router.get("/lens", wrap(async (req) => {
    const url = text(req.query.url, 1500);
    if (!/^https?:\/\/.+/i.test(url)) throw bad("Paste a public image URL (starting with http or https).");

    const data = await serp("google_lens", { url, type: "all", hl: "en" }, DAY);

    const graph = Array.isArray(data.knowledge_graph) ? data.knowledge_graph : [];

    return {
        knowledge: graph.slice(0, 3).map(item => ({
            title: item.title,
            subtitle: item.subtitle,
            link: item.link,
            image: item.image
        })),
        matches: (data.visual_matches || []).slice(0, 12).map(item => ({
            title: item.title,
            link: item.link,
            source: item.source,
            thumbnail: item.thumbnail || item.image
        }))
    };
}));

// ---------- 14, 15. Destination information + travel activities (Google Search) ----------
router.get("/info", wrap(async (req) => {
    const q = text(req.query.q, 140);
    if (!q) throw bad("Enter what to search.");

    const data = await serp("google", { q, hl: "en", gl: "in" }, DAY);

    const graph = data.knowledge_graph || null;
    const facts = [];

    if (graph) {
        const skip = ["title", "type", "description", "header_images", "kgmid", "knowledge_graph_search_link", "serpapi_knowledge_graph_search_link", "source", "thumbnail", "image"];
        Object.keys(graph).forEach(key => {
            if (skip.includes(key) || facts.length >= 8) return;
            if (typeof graph[key] === "string" && graph[key].length < 160) {
                facts.push({ label: key.replace(/_/g, " "), value: graph[key] });
            }
        });
    }

    return {
        knowledge: graph ? {
            title: graph.title,
            type: graph.type,
            description: graph.description,
            source: graph.source && graph.source.link ? { name: graph.source.name, link: graph.source.link } : null,
            images: (graph.header_images || []).slice(0, 4).map(image => image.image),
            facts
        } : null,
        answer: data.answer_box ? (data.answer_box.answer || data.answer_box.snippet || null) : null,
        results: (data.organic_results || []).slice(0, 6).map(item => ({
            title: item.title,
            link: item.link,
            snippet: item.snippet,
            source: item.displayed_link
        })),
        questions: (data.related_questions || []).slice(0, 4).map(item => ({
            question: item.question,
            snippet: item.snippet
        }))
    };
}));

// ---------- 16. Events ----------
router.get("/events", wrap(async (req) => {
    const city = text(req.query.city, 100);
    if (!city) throw bad("Enter a city.");

    const data = await serp("google_events", { q: "Events in " + city }, 3 * HOUR);

    return {
        events: (data.events_results || []).slice(0, 16).map(event => ({
            title: event.title,
            when: event.date && event.date.when,
            start: event.date && event.date.start_date,
            address: Array.isArray(event.address) ? event.address.join(", ") : event.address,
            venue: event.venue && event.venue.name,
            thumbnail: event.thumbnail,
            ticketLink: event.ticket_info && event.ticket_info[0] ? event.ticket_info[0].link : event.link,
            description: event.description
        }))
    };
}));

module.exports = router;

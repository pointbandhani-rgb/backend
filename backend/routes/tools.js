// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/tools.js
const express = require("express");
const { serp, isConfigured } = require("../services/serpApi");
const router = express.Router();
router.get("/weather", async (req, res) => {
    try {
        const city = String(req.query.city || "").trim();
        if (!city) {
            res.status(400).json({ message: "Enter a city." });
            return;
        }
        const geo = await fetch(
            "https://geocoding-api.open-meteo.com/v1/search?name=" +
                encodeURIComponent(city) +
                "&count=1&language=en&format=json",
        );
        const gd = await geo.json();
        const place = gd.results?.[0];
        if (!place) {
            res.status(404).json({ message: "Location not found." });
            return;
        }
        const response = await fetch(
            "https://api.open-meteo.com/v1/forecast?latitude=" +
                place.latitude +
                "&longitude=" +
                place.longitude +
                "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5",
        );
        const data = await response.json();
        res.json({
            place: place.name + ", " + (place.country || ""),
            current: data.current,
            daily: data.daily,
            source: "Open-Meteo",
            disclaimer:
                "Forecast guidance only; check local authorities for severe weather.",
        });
    }

    catch (error) {
        res.status(502).json({
            message: "Weather service is temporarily unavailable.",
        });
    }
});
router.get("/currency", async (req, res) => {
    try {
        const from = String(req.query.from || "INR").toUpperCase();
        const to = String(req.query.to || "USD").toUpperCase();
        const amount = Math.max(0, Number(req.query.amount) || 1);
        if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
            res.status(400).json({
                message: "Use three-letter currency codes.",
            });
            return;
        }
        const response = await fetch(
            "https://api.frankfurter.app/latest?from=" + from + "&to=" + to,
        );
        const data = await response.json();
        if (!response.ok || !data.rates?.[to]) {
            res.status(400).json({ message: "Currency pair is unavailable." });
            return;
        }
        res.json({
            from,
            to,
            amount,
            rate: data.rates[to],
            converted: amount * data.rates[to],
            date: data.date,
            source: "Frankfurter reference rates",
            disclaimer:
                "Indicative reference rate; bank/card fees and cash rates may differ.",
        });
    }

    catch (error) {
        res.status(502).json({
            message: "Currency service is temporarily unavailable.",
        });
    }
});
// Category -> Google Maps search text aur OpenStreetMap tags
const placeTypes = {
    // ----- Nearby / Explore -----
    tourism: { label: "tourist attractions", tags: ['"tourism"~"attraction|museum|viewpoint|zoo|theme_park"'] },
    historic: { label: "historic sites and monuments", tags: ['"historic"~"monument|castle|fort|memorial|ruins|archaeological_site"', '"tourism"="attraction"'] },
    museum: { label: "museums", tags: ['"tourism"="museum"'] },
    park: { label: "parks and gardens", tags: ['"leisure"~"park|garden"'] },
    temple: { label: "temples and places of worship", tags: ['"amenity"="place_of_worship"'] },
    shopping: { label: "shopping malls and markets", tags: ['"shop"~"mall|department_store"', '"amenity"="marketplace"'] },
    hospital: { label: "hospitals", tags: ['"amenity"~"hospital|clinic"'] },
    pharmacy: { label: "pharmacies", tags: ['"amenity"="pharmacy"'] },
    atm: { label: "ATMs", tags: ['"amenity"~"atm|bank"'] },
    petrol: { label: "petrol pumps", tags: ['"amenity"="fuel"'] },
    police: { label: "police stations", tags: ['"amenity"="police"'] },
    // ----- Food -----
    restaurant: { label: "restaurants", tags: ['"amenity"="restaurant"'] },
    veg: { label: "pure vegetarian restaurants", tags: ['"amenity"="restaurant"]["diet:vegetarian"~"yes|only"'] },
    cafe: { label: "cafes", tags: ['"amenity"="cafe"'] },
    fastfood: { label: "street food and fast food", tags: ['"amenity"~"fast_food|food_court"'] },
    bakery: { label: "bakeries", tags: ['"shop"~"bakery|pastry"'] },
    sweets: { label: "sweet shops", tags: ['"shop"~"confectionery|pastry"'] },
    // ----- Activities -----
    themepark: { label: "theme parks, zoos and aquariums", tags: ['"tourism"~"theme_park|zoo|aquarium"'] },
    adventure: { label: "adventure activities", tags: ['"leisure"~"water_park|sports_centre"', '"sport"~"climbing|paragliding|diving|surfing"'] },
    tours: { label: "sightseeing tours", tags: ['"tourism"~"information|attraction"'] },
};

const osmHeaders = {
    "User-Agent": "ABJourneys-Travel-App/1.0 (" + (process.env.SUPPORT_EMAIL || "support@ABJourneys.example") + ")",
    "Accept": "application/json",
};

// Do jagah ke beech doori (km)
function distanceKm(lat1, lon1, lat2, lon2) {
    const toRad = (value) => (value * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const x =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

    return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

// Results me doori jodta hai aur paas wala pehle rakhta hai
function addDistance(list, center) {
    if (!center) {
        return list;
    }

    const withDistance = list.map((item) => {
        const lat = Number(item.lat);
        const lon = Number(item.lon);

        if (Number.isFinite(lat) && Number.isFinite(lon)) {
            return { ...item, distanceKm: Math.round(distanceKm(center.lat, center.lon, lat, lon) * 10) / 10 };
        }

        return item;
    });

    return withDistance.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
}

// URL se JSON laata hai. Server ne error page bheja to saaf error deta hai
async function getJson(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        const body = await response.text();

        if (!response.ok) {
            throw new Error("Map server answered " + response.status);
        }

        try {
            return JSON.parse(body);
        }

        catch (parseError) {
            throw new Error("Map server sent an invalid answer");
        }
    }

    finally {
        clearTimeout(timer);
    }
}

// Overpass ke kai free servers hain. Ek band ho to agla try hota hai.
const overpassServers = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
];

async function overpassSearch(query, index) {
    if (index >= overpassServers.length) {
        throw new Error("All map servers are busy");
    }

    try {
        return await getJson(overpassServers[index], {
            method: "POST",
            headers: { ...osmHeaders, "Content-Type": "application/x-www-form-urlencoded" },
            body: "data=" + encodeURIComponent(query),
        });
    }

    catch (error) {
        console.log("Overpass server " + (index + 1) + " failed: " + error.message);
        return overpassSearch(query, index + 1);
    }
}

// Google Maps (SerpApi): city ya GPS location dono chalte hain
async function placesFromSerp(city, type, center) {
    const data = await serp("google_maps", {
        type: "search",
        q: center ? type.label : type.label + " in " + city,
        ll: center ? "@" + center.lat + "," + center.lon + ",14z" : "",
        hl: "en",
        gl: "in",
    }, 6 * 3600);

    let list = data.local_results || [];

    if (list.length === 0 && data.place_results) {
        list = [data.place_results];
    }

    return list.slice(0, 15).map((item) => {
        const gps = item.gps_coordinates || {};

        return {
            name: item.title,
            address: item.address || "",
            lat: gps.latitude,
            lon: gps.longitude,
            type: item.type || "",
            rating: item.rating,
            reviews: item.reviews,
            thumbnail: item.thumbnail,
            open: typeof item.hours === "string" ? item.hours : item.open_state || "",
        };
    });
}

// Aakhri rasta: Nominatim se seedha "restaurants in Jaipur" jaisa search
async function placesFromNominatim(city, type, center) {
    let url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=15&q=";

    if (center) {
        const box = [center.lon - 0.08, center.lat + 0.08, center.lon + 0.08, center.lat - 0.08].join(",");
        url += encodeURIComponent(type.label) + "&viewbox=" + box + "&bounded=1";
    }
    else {
        url += encodeURIComponent(type.label + " in " + city);
    }

    const list = await getJson(url, { headers: osmHeaders });

    if (!Array.isArray(list)) {
        return [];
    }

    return list.map((item) => {
        return {
            name: item.name || String(item.display_name || "").split(",")[0],
            address: item.display_name || city,
            lat: item.lat,
            lon: item.lon,
            type: item.type || "",
        };
    });
}

async function placesFromOsm(city, type, center) {
    let point = center;

    if (!point) {
        const geo = await getJson(
            "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(city),
            { headers: osmHeaders },
        );

        if (!Array.isArray(geo) || geo.length === 0) {
            return [];
        }

        point = { lat: Number(geo[0].lat), lon: Number(geo[0].lon) };
    }

    const parts = type.tags.map((tag) => {
        return "nwr[" + tag + "][name](around:5000," + point.lat + "," + point.lon + ");";
    });
    const query = "[out:json][timeout:20];(" + parts.join("") + ");out center 30;";

    let elements = [];

    try {
        const data = await overpassSearch(query, 0);
        elements = Array.isArray(data.elements) ? data.elements : [];
    }

    catch (error) {
        console.log("Overpass failed, trying Nominatim search: " + error.message);
        return placesFromNominatim(city, type, center);
    }

    if (elements.length === 0) {
        return placesFromNominatim(city, type, center);
    }

    const list = elements.slice(0, 30).map((item) => {
        const tags = item.tags || {};
        const middle = item.center || {};
        const address = [tags["addr:street"], tags["addr:city"]].filter(Boolean).join(", ");

        return {
            name: tags.name,
            address: address || city || "Near you",
            lat: item.lat || middle.lat,
            lon: item.lon || middle.lon,
            type: tags.cuisine || tags.tourism || tags.amenity || tags.historic || tags.shop || "",
        };
    });

    return addDistance(list, point).slice(0, 20);
}

// GET /api/tools/places?category=restaurant&city=Jaipur
// ya  /api/tools/places?category=restaurant&lat=26.9&lon=75.8  (user ki location)
router.get("/places", async (req, res) => {
    try {
        const city = String(req.query.city || "").trim();
        const type = placeTypes[String(req.query.category || "tourism")] || placeTypes.tourism;
        const lat = parseFloat(req.query.lat);
        const lon = parseFloat(req.query.lon);
        let center = null;

        if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            center = { lat: lat, lon: lon };
        }

        if (!city && !center) {
            res.status(400).json({ message: "Enter a destination or allow your location." });
            return;
        }

        let results = [];
        let source = "";

        if (isConfigured()) {
            try {
                results = await placesFromSerp(city, type, center);
                results = addDistance(results, center);
                source = "Google Maps (SerpApi)";
            }
            catch (error) {
                console.log("Places via SerpApi failed: " + error.message);
            }
        }

        if (results.length === 0) {
            results = await placesFromOsm(city, type, center);
            source = "OpenStreetMap";
        }

        res.json({
            results: results,
            source: source,
            nearYou: Boolean(center),
            disclaimer: "Search results may be incomplete. Confirm opening hours and access with the venue.",
        });
    }

    catch (error) {
        console.log("Places failed: " + error.message);
        res.status(502).json({
            message: "Place search could not reach the map service. Check the internet on the server and try again.",
        });
    }
});

module.exports = router;

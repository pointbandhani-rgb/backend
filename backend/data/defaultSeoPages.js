// Backend / Express API | PROJECT COMMENT: Is file mein static sample data, destinations, ya configuration data rakha gaya hai. | Location: backend/data/defaultSeoPages.js
// Har page ka default meta title aur meta description.
// Admin panel -> SEO Manager me se SEO wala inhe badal sakta hai.

const defaultSeoPages = [
    {
        path: "/",
        label: "Home",
        metaTitle: "AB Journeys | Premium Travel Super App",
        metaDescription: "Discover destinations, plan trips with AI, compare flights and hotels and organise every journey in one place."
    },
    {
        path: "/destinations",
        label: "Destinations",
        metaTitle: "Destinations | AB Journeys",
        metaDescription: "Explore handpicked destinations across the world with best travel seasons, highlights and trip ideas."
    },
    {
        path: "/live-search",
        label: "Live Search",
        metaTitle: "Live Travel Search | AB Journeys",
        metaDescription: "Search live flights, hotels, places, directions and events from one search bar."
    },
    {
        path: "/membership",
        label: "Membership",
        metaTitle: "Membership | AB Journeys",
        metaDescription: "Join AB Journeys membership for exclusive travel benefits, offers and priority support."
    },
    {
        path: "/about",
        label: "About us",
        metaTitle: "About AB Journeys",
        metaDescription: "Learn about AB Journeys, our story, our team and how we make travel planning simple."
    },
    {
        path: "/contact",
        label: "Contact",
        metaTitle: "Contact AB Journeys",
        metaDescription: "Get in touch with the AB Journeys team for help with trips, bookings and support."
    },
    {
        path: "/assistant",
        label: "AI Assistant",
        metaTitle: "AI Travel Assistant | AB Journeys",
        metaDescription: "Ask our AI travel assistant for itineraries, budgets, routes and local tips."
    },
    {
        path: "/planner",
        label: "AI Trip Planner",
        metaTitle: "AI Trip Planner | AB Journeys",
        metaDescription: "Create a day-wise AI itinerary with budget estimates for any destination."
    },
    {
        path: "/flights",
        label: "Flights",
        metaTitle: "Flights | AB Journeys",
        metaDescription: "Search flights, compare fares and request your booking with AB Journeys."
    },
    {
        path: "/hotels",
        label: "Hotels",
        metaTitle: "Hotels | AB Journeys",
        metaDescription: "Find hotels and stays with ratings, photos and guest reviews."
    },
    {
        path: "/bus",
        label: "Bus",
        metaTitle: "Bus Tickets | AB Journeys",
        metaDescription: "Request bus travel for your trip with AB Journeys."
    },
    {
        path: "/train",
        label: "Train",
        metaTitle: "Train Tickets | AB Journeys",
        metaDescription: "Request train travel for your trip with AB Journeys."
    },
    {
        path: "/rental",
        label: "Car Rental",
        metaTitle: "Car Rental | AB Journeys",
        metaDescription: "Request a rental car or cab for your journey."
    },
    {
        path: "/activities",
        label: "Activities",
        metaTitle: "Things To Do | AB Journeys",
        metaDescription: "Discover attractions, tours and activities at your destination."
    },
    {
        path: "/packages",
        label: "Packages",
        metaTitle: "Holiday Packages | AB Journeys",
        metaDescription: "Browse curated holiday packages for every budget and travel style."
    },
    {
        path: "/food",
        label: "Restaurants",
        metaTitle: "Restaurants and Food | AB Journeys",
        metaDescription: "Find top rated restaurants and local food around any city."
    },
    {
        path: "/maps",
        label: "Maps",
        metaTitle: "Travel Maps | AB Journeys",
        metaDescription: "Explore maps, nearby places and routes for your trip."
    },
    {
        path: "/nearby",
        label: "Nearby",
        metaTitle: "Nearby Places | AB Journeys",
        metaDescription: "Discover places, food and attractions near you."
    },
    {
        path: "/routes",
        label: "Routes",
        metaTitle: "Route Planner | AB Journeys",
        metaDescription: "Plan routes by car, transit or on foot."
    },
    {
        path: "/weather",
        label: "Weather",
        metaTitle: "Travel Weather | AB Journeys",
        metaDescription: "Check the weather forecast for your destination before you travel."
    },
    {
        path: "/currency",
        label: "Currency",
        metaTitle: "Currency Converter | AB Journeys",
        metaDescription: "Convert currencies quickly with live exchange rates."
    },
    {
        path: "/translator",
        label: "Translator",
        metaTitle: "Travel Translator | AB Journeys",
        metaDescription: "Translate text and speech while you travel."
    },
    {
        path: "/budget",
        label: "Budget",
        metaTitle: "Travel Budget Manager | AB Journeys",
        metaDescription: "Track trip expenses and manage your travel budget."
    },
    {
        path: "/visa",
        label: "Visa",
        metaTitle: "Visa Information | AB Journeys",
        metaDescription: "Check visa requirements and travel documents for your trip."
    },
    {
        path: "/safety",
        label: "Safety",
        metaTitle: "Travel Safety and SOS | AB Journeys",
        metaDescription: "Safety tips and SOS tools to travel with confidence."
    },
    {
        path: "/photo-ai",
        label: "Photo AI",
        metaTitle: "Landmark Recognition | AB Journeys",
        metaDescription: "Identify landmarks and places from your travel photos using AI."
    },
    {
        path: "/camera-ai",
        label: "Camera AI",
        metaTitle: "Camera AI | AB Journeys",
        metaDescription: "Use your camera to recognise places and get travel information."
    },
    {
        path: "/voice",
        label: "Voice",
        metaTitle: "Voice Assistant | AB Journeys",
        metaDescription: "Talk to your travel assistant using voice."
    },
    {
        path: "/rag",
        label: "Document Assistant",
        metaTitle: "PDF Document Assistant | AB Journeys",
        metaDescription: "Upload a PDF and ask questions from it using AI."
    },
    {
        path: "/journal",
        label: "Journal",
        metaTitle: "Travel Journal | AB Journeys",
        metaDescription: "Write and save your travel memories."
    },
    {
        path: "/groups",
        label: "Group Travel",
        metaTitle: "Group Travel | AB Journeys",
        metaDescription: "Plan trips together with friends and family in group chat."
    },
    {
        path: "/reviews",
        label: "Reviews",
        metaTitle: "Reviews | AB Journeys",
        metaDescription: "Read traveller reviews and ratings."
    },
    {
        path: "/blog",
        label: "Blog",
        metaTitle: "Travel Blog | AB Journeys",
        metaDescription: "Travel stories, guides and tips from AB Journeys."
    },
    {
        path: "/faqs",
        label: "FAQs",
        metaTitle: "FAQs | AB Journeys",
        metaDescription: "Answers to common questions about AB Journeys."
    },
    {
        path: "/pricing",
        label: "Pricing",
        metaTitle: "Pricing | AB Journeys",
        metaDescription: "See AB Journeys plans and pricing."
    },
    {
        path: "/services",
        label: "Services",
        metaTitle: "Services | AB Journeys",
        metaDescription: "All AB Journeys travel services in one place."
    },
    {
        path: "/support",
        label: "Support",
        metaTitle: "Support | AB Journeys",
        metaDescription: "Get help from AB Journeys customer support."
    },
    {
        path: "/customer-service",
        label: "Customer Service",
        metaTitle: "Customer Service | AB Journeys",
        metaDescription: "Contact AB Journeys customer service."
    },
    {
        path: "/careers",
        label: "Careers",
        metaTitle: "Careers | AB Journeys",
        metaDescription: "Join the AB Journeys team."
    },
    {
        path: "/terms",
        label: "Terms",
        metaTitle: "Terms and Conditions | AB Journeys",
        metaDescription: "Read the AB Journeys terms and conditions."
    },
    {
        path: "/privacy",
        label: "Privacy",
        metaTitle: "Privacy Policy | AB Journeys",
        metaDescription: "Read how AB Journeys protects your data."
    },
    {
        path: "/cancellation-policy",
        label: "Cancellation Policy",
        metaTitle: "Cancellation Policy | AB Journeys",
        metaDescription: "Read the AB Journeys cancellation and refund policy."
    },
    {
        path: "/login",
        label: "Sign in",
        metaTitle: "Sign in | AB Journeys",
        metaDescription: "Sign in to your AB Journeys account."
    },
    {
        path: "/register",
        label: "Join",
        metaTitle: "Join AB Journeys",
        metaDescription: "Create your free AB Journeys account."
    },
    {
        path: "/forgot-password",
        label: "Forgot password",
        metaTitle: "Forgot Password | AB Journeys",
        metaDescription: "Reset your AB Journeys account password."
    },
    {
        path: "/dashboard",
        label: "Dashboard",
        metaTitle: "My Dashboard | AB Journeys",
        metaDescription: "Your trips, bookings and travel tools in one place."
    },
    {
        path: "/trips",
        label: "My Trips",
        metaTitle: "My Trips | AB Journeys",
        metaDescription: "View and manage your saved trips."
    },
    {
        path: "/my-bookings",
        label: "My Bookings",
        metaTitle: "My Bookings | AB Journeys",
        metaDescription: "View and manage your booking requests."
    },
    {
        path: "/wishlist",
        label: "Wishlist",
        metaTitle: "Wishlist | AB Journeys",
        metaDescription: "Your saved destinations and travel ideas."
    },
    {
        path: "/profile",
        label: "Profile",
        metaTitle: "My Profile | AB Journeys",
        metaDescription: "Manage your AB Journeys profile and preferences."
    },
    {
        path: "/payment",
        label: "Payment",
        metaTitle: "Payment | AB Journeys",
        metaDescription: "Secure payment for your AB Journeys membership or booking."
    },
    {
        path: "/notifications",
        label: "Notifications",
        metaTitle: "Notifications | AB Journeys",
        metaDescription: "Your latest AB Journeys notifications."
    }
];

module.exports = defaultSeoPages;

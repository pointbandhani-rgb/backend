// Backend / Express API | PROJECT COMMENT: Is file mein external service, mailer, AI, ya reusable backend service rakha gaya hai. | Location: backend/services/vision.js
// Photo ko AI (Groq vision model) se samajhne ke liye ek hi jagah.

// Ye purana model Groq se hat chuka hai. Agar .env me ye likha ho to ise ignore karte hain.
const RETIRED_MODELS = ["meta-llama/llama-4-scout-17b-16e-instruct", "meta-llama/llama-4-maverick-17b-128e-instruct"];
const DEFAULT_MODEL = "qwen/qwen3.8-27b";

function visionModel() {
    const fromEnv = String(process.env.GROQ_VISION_MODEL || "").trim();

    if (!fromEnv || RETIRED_MODELS.includes(fromEnv)) {
        return DEFAULT_MODEL;
    }

    return fromEnv;
}

// image: data:image/... wala text, prompt: AI ko kya poochna hai
async function askVision(image, prompt) {
    const model = visionModel();

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            Authorization: "Bearer " + process.env.GROQ_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: model,
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: String(prompt).slice(0, 3000) },
                        { type: "image_url", image_url: { url: image } }
                    ]
                }
            ],
            temperature: 0.2
        })
    });

    const data = await response.json();

    if (!response.ok) {
        const error = new Error((data.error && data.error.message) || "Vision provider request failed.");
        error.status = 502;
        throw error;
    }

    let answer = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "";

    // Kuch models <think>...</think> likhte hain, use hata do
    answer = answer.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

    return { answer: answer, model: model };
}

module.exports = { askVision, visionModel };

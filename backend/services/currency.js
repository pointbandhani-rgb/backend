const RATE_URL = "https://open.er-api.com/v6/latest/INR";
const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

let cachedRates;

function fractionDigits(currency) {
    try {
        return new Intl.NumberFormat("en", {
            style: "currency",
            currency: currency,
        }).resolvedOptions().maximumFractionDigits;
    }
    catch (error) {
        throw new Error("Choose a valid payment currency.");
    }
}

async function getInrRate(currency) {
    if (!/^[A-Z]{3}$/.test(currency)) {
        throw new Error("Choose a valid payment currency.");
    }
    if (currency === "INR") return 1;

    if (!cachedRates || cachedRates.expiresAt <= Date.now()) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        let response;
        try {
            response = await fetch(RATE_URL, { signal: controller.signal });
        }
        catch (error) {
            throw new Error("Currency conversion is unavailable. Please try again.");
        }
        finally {
            clearTimeout(timeout);
        }

        if (!response.ok) {
            throw new Error("Currency conversion is unavailable. Please try again.");
        }

        let data;
        try {
            data = await response.json();
        }
        catch (error) {
            throw new Error("Currency conversion returned an invalid response.");
        }

        if (data.result !== "success" || !data.rates || data.rates.INR !== 1) {
            throw new Error("Currency conversion returned an invalid response.");
        }
        const nextUpdate = Number(data.time_next_update_unix) * 1000;
        cachedRates = {
            rates: data.rates,
            expiresAt: Math.min(
                Date.now() + CACHE_MAX_AGE_MS,
                nextUpdate > Date.now() ? nextUpdate : Date.now() + CACHE_MAX_AGE_MS,
            ),
        };
    }

    const rate = Number(cachedRates.rates[currency]);
    if (!Number.isFinite(rate) || rate <= 0) {
        throw new Error("Currency conversion is unavailable for " + currency + ".");
    }
    return rate;
}

async function convertInr(amount, currency) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
        throw new Error("The payment amount must be greater than zero.");
    }

    const rate = await getInrRate(currency);
    const digits = fractionDigits(currency);
    const factor = 10 ** digits;
    const converted = value * rate;
    let amountMinor = Math.round(converted * factor);

    if (digits === 3) {
        amountMinor = Math.round(amountMinor / 10) * 10;
    }
    if (amountMinor < (digits === 3 ? 10 : 1)) {
        throw new Error("The converted amount is too small to charge in " + currency + ".");
    }

    return {
        amountMinor: amountMinor,
        amount: amountMinor / factor,
        factor: factor,
        rate: rate,
    };
}

function formatCurrencyAmount(amount, currency) {
    const code = currency || "INR";
    return code + " " + Number(amount).toFixed(fractionDigits(code));
}

module.exports = { convertInr, formatCurrencyAmount, getInrRate };

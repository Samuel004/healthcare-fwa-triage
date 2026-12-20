export const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

async function request(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: { "Content-Type": "application/json", ...options.headers },
        ...options,
    });

    if (!res.ok) {
        let message = `API error (${res.status})`;
        try {
            const errBody = await res.json();
            if (errBody?.detail) {
                message = typeof errBody.detail === "string"
                    ? errBody.detail
                    : JSON.stringify(errBody.detail);
            }
        } catch {
            // Ignore JSON parse errors on non-JSON error responses
        }
        throw new Error(message);
    }

    return res.json();
}

export function fetchProviders({
    riskTier = "",
    search = "",
    anomalyOnly = false,
    limit = 100,
    offset = 0,
} = {}) {
    const params = new URLSearchParams();
    if (riskTier && riskTier !== "All") params.set("risk_tier", riskTier);
    if (search.trim()) params.set("search", search.trim());
    if (anomalyOnly) params.set("anomaly_only", "true");
    params.set("limit", String(limit));
    params.set("offset", String(offset));

    return request(`/providers?${params.toString()}`);
}

export function fetchProviderDetail(providerId) {
    return request(`/providers/${encodeURIComponent(providerId)}`);
}

export function fetchMetrics() {
    return request("/metrics");
}

export function predictProfile(payload) {
    return request("/predict", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}
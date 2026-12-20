import { useEffect, useState } from "react";
import {
    RotateCcw,
    AlertTriangle,
    CheckCircle2,
    Flame,
    Loader2,
    SlidersHorizontal,
} from "lucide-react";
import { fetchProviderDetail, predictProfile } from "../api/client";
import { formatCurrency, formatPercent, getRiskStyle } from "../utils/formatters";
import ShapChart from "./ShapChart";

const SLIDERS = [
    { key: "total_claims", label: "Total Claims", min: 1, max: 4000, step: 5, format: (v) => Math.round(v).toLocaleString() },
    { key: "total_reimbursed", label: "Total Reimbursed ($)", min: 0, max: 6000000, step: 10000, format: (v) => formatCurrency(v) },
    { key: "avg_claim_reimbursed", label: "Avg Claim Amount ($)", min: 0, max: 15000, step: 50, format: (v) => formatCurrency(v) },
    { key: "inpatient_ratio", label: "Inpatient Claim Share", min: 0, max: 1, step: 0.01, format: (v) => formatPercent(v, 0) },
    { key: "avg_inpatient_los", label: "Avg Inpatient Stay (Days)", min: 0, max: 30, step: 0.5, format: (v) => `${Number(v).toFixed(1)}d` },
    { key: "avg_diag_codes_per_claim", label: "Avg Diagnosis Codes / Claim", min: 0, max: 10, step: 0.1, format: (v) => Number(v).toFixed(1) },
    { key: "duplicate_claim_rate", label: "Same-Day Repeat Claim Rate", min: 0, max: 0.5, step: 0.01, format: (v) => formatPercent(v, 1) },
    { key: "claims_per_attending_physician", label: "Claims per Attending MD", min: 1, max: 200, step: 1, format: (v) => Number(v).toFixed(0) },
];

function extractSliders(source = {}) {
    const result = {};
    for (const s of SLIDERS) {
        result[s.key] = Number(source[s.key] ?? s.min);
    }
    return result;
}

export default function AuditSimulator({ featureMedians, providers = [], initialSeed }) {
    const [baseProviderId, setBaseProviderId] = useState(initialSeed?.providerId || "");
    const [values, setValues] = useState(() =>
        extractSliders(initialSeed?.features || featureMedians || {})
    );
    const [prediction, setPrediction] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Sync if user clicked "Test in Simulator" from ProviderDrawer
    useEffect(() => {
        if (initialSeed?.features) {
            setBaseProviderId(initialSeed.providerId || "");
            setValues(extractSliders(initialSeed.features));
        } else if (!baseProviderId && featureMedians) {
            setValues(extractSliders(featureMedians));
        }
    }, [initialSeed, featureMedians]);

    // Debounced live prediction whenever sliders or base provider change
    useEffect(() => {
        if (!featureMedians) return;
        let cancelled = false;

        const timer = setTimeout(async () => {
            setLoading(true);
            setError("");
            try {
                const payload = {
                    ...values,
                    ...(baseProviderId ? { base_provider_id: baseProviderId } : {}),
                };
                const res = await predictProfile(payload);
                if (!cancelled) setPrediction(res);
            } catch (err) {
                if (!cancelled) setError(err.message || "Prediction failed.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [values, baseProviderId, featureMedians]);

    async function handlePresetChange(newProviderId) {
        setBaseProviderId(newProviderId);
        if (!newProviderId) {
            setValues(extractSliders(featureMedians || {}));
            return;
        }
        try {
            const detail = await fetchProviderDetail(newProviderId);
            setValues(extractSliders(detail.features));
        } catch (err) {
            setError(err.message || "Failed to load preset provider.");
        }
    }

    const riskStyle = getRiskStyle(prediction?.risk_tier);
    const topPresets = providers.slice(0, 15);

    return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Panel: Controls & Sliders */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                        <h2 className="flex items-center gap-2 text-base font-bold text-white">
                            <SlidersHorizontal className="h-4 w-4 text-sky-400" />
                            What-If Billing Controls
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-400">
                            Adjust metrics to test live fraud probability &amp; SHAP shifts
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => handlePresetChange("")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-600 hover:text-white"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset to Median
                    </button>
                </div>

                {/* Baseline Preset Dropdown */}
                <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-400">
                        Starting Baseline Profile
                    </label>
                    <select
                        value={baseProviderId}
                        onChange={(e) => handlePresetChange(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                        <option value="">Dataset Peer Median (Typical Clinic)</option>
                        {topPresets.map((p) => (
                            <option key={p.Provider} value={p.Provider}>
                                {p.Provider} — {p.risk_tier} ({formatPercent(p.fraud_probability)} ·{" "}
                                {formatCurrency(p.expected_recovery)})
                            </option>
                        ))}
                    </select>
                </div>

                {/* Sliders */}
                <div className="mt-5 space-y-4">
                    {SLIDERS.map((s) => {
                        const val = values[s.key] ?? s.min;
                        return (
                            <div key={s.key}>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-slate-300">{s.label}</span>
                                    <span className="font-mono font-semibold text-sky-300">
                                        {s.format(val)}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={s.min}
                                    max={s.max}
                                    step={s.step}
                                    value={Math.min(s.max, Math.max(s.min, val))}
                                    onChange={(e) =>
                                        setValues((prev) => ({
                                            ...prev,
                                            [s.key]: Number(e.target.value),
                                        }))
                                    }
                                    className="mt-1.5 w-full cursor-pointer accent-sky-500"
                                />
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Right Panel: Live Inference & SHAP Explanation */}
            <section className="space-y-5 lg:col-span-7">
                {error && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
                        {error}
                    </div>
                )}

                {/* Score Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                        <div className="flex items-center justify-between">
                            <span className="text-xs uppercase tracking-wider text-slate-400">
                                Simulated Risk
                            </span>
                            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />}
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-2xl font-bold text-white">
                                {prediction ? formatPercent(prediction.fraud_probability) : "—"}
                            </span>
                            {prediction && (
                                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${riskStyle.badge}`}>
                                    {prediction.risk_tier}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                        <span className="text-xs uppercase tracking-wider text-slate-400">
                            Expected Recovery
                        </span>
                        <p className="mt-2 text-2xl font-bold text-emerald-400">
                            {prediction ? formatCurrency(prediction.expected_recovery) : "—"}
                        </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                        <span className="text-xs uppercase tracking-wider text-slate-400">
                            Structure Check
                        </span>
                        <div className="mt-2">
                            {prediction?.anomaly_flag === 1 ? (
                                <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
                                    <AlertTriangle className="h-4 w-4" />
                                    Anomaly Outlier
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-300">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                                    Normal Structure
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Live SHAP Bar Chart */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-white">
                            Live SHAP Drivers (Simulated Profile)
                        </h3>
                        <span className="text-xs text-slate-400">Updates 300ms after slider change</span>
                    </div>
                    <ShapChart shapValues={prediction?.shap_values || []} maxItems={8} />
                </div>

                {/* Live Top Red Flags */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                        <Flame className="h-4 w-4 text-rose-400" />
                        Simulated Red Flags
                    </h3>
                    {prediction?.top_red_flags?.length ? (
                        <ul className="mt-3 space-y-2">
                            {prediction.top_red_flags.map((flag, idx) => (
                                <li
                                    key={idx}
                                    className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-100"
                                >
                                    #{idx + 1} · {flag}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="mt-2 text-xs text-slate-400">
                            No positive fraud drivers triggered for this profile.
                        </p>
                    )}
                </div>
            </section>
        </div>
    );
}
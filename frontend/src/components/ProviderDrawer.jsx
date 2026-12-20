import { useEffect, useState } from "react";
import {
    X,
    AlertTriangle,
    CheckCircle2,
    SlidersHorizontal,
    Flame,
    Loader2,
} from "lucide-react";
import { fetchProviderDetail } from "../api/client";
import { formatCurrency, formatPercent, getRiskStyle } from "../utils/formatters";
import ShapChart from "./ShapChart";
import PeerComparisonChart from "./PeerComparisonChart";

export default function ProviderDrawer({ providerId, onClose, onOpenInSimulator }) {
    const [detail, setDetail] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!providerId) return;
        let cancelled = false;

        async function loadDetail() {
            setLoading(true);
            setError("");
            try {
                const res = await fetchProviderDetail(providerId);
                if (!cancelled) setDetail(res);
            } catch (err) {
                if (!cancelled) setError(err.message || "Failed to load provider audit details.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadDetail();
        return () => {
            cancelled = true;
        };
    }, [providerId]);

    useEffect(() => {
        if (!providerId) return;
        function onKeyDown(e) {
            if (e.key === "Escape") onClose();
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [providerId, onClose]);

    if (!providerId) return null;

    const riskStyle = getRiskStyle(detail?.risk_tier);

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
            {/* Backdrop click closes drawer */}
            <div className="flex-1" onClick={onClose} />

            <aside className="flex h-full w-full max-w-3xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
                {/* Drawer Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <h2 className="font-mono text-xl font-bold text-white">{providerId}</h2>
                        {detail && (
                            <>
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${riskStyle.badge}`}
                                >
                                    <span className={`h-1.5 w-1.5 rounded-full ${riskStyle.dot}`} />
                                    {detail.risk_tier}
                                </span>

                                {detail.anomaly_flag === 1 ? (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                                        <AlertTriangle className="h-3.5 w-3.5" />
                                        Anomaly Outlier
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs text-slate-400">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                        Normal Structure
                                    </span>
                                )}
                            </>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        {detail && onOpenInSimulator && (
                            <button
                                type="button"
                                onClick={() => onOpenInSimulator(detail)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
                            >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                Test in Simulator
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close audit drawer"
                            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 space-y-6 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                            Computing SHAP audit explanations...
                        </div>
                    ) : error ? (
                        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
                            {error}
                        </div>
                    ) : detail ? (
                        <>
                            {/* Score & Recovery Gauge Cards */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                                    <p className="text-xs uppercase tracking-wider text-slate-400">
                                        Fraud Probability
                                    </p>
                                    <p className="mt-1 text-2xl font-bold text-white">
                                        {formatPercent(detail.fraud_probability)}
                                    </p>
                                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                                        <div
                                            className={`h-full ${riskStyle.bar}`}
                                            style={{ width: `${Math.min(100, detail.fraud_probability * 100)}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                                    <p className="text-xs uppercase tracking-wider text-slate-400">
                                        Expected Recovery
                                    </p>
                                    <p className="mt-1 text-2xl font-bold text-emerald-400">
                                        {formatCurrency(detail.expected_recovery)}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        Total Billed: {formatCurrency(detail.features.total_reimbursed)}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                                    <p className="text-xs uppercase tracking-wider text-slate-400">
                                        Anomaly Score
                                    </p>
                                    <p className="mt-1 text-2xl font-bold text-amber-300">
                                        {detail.anomaly_score.toFixed(3)}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        {detail.anomaly_flag === 1
                                            ? "Flagged by Isolation Forest"
                                            : "Within normal peer cluster"}
                                    </p>
                                </div>
                            </div>

                            {/* Top 5 Quantitative Red Flags */}
                            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                                    <Flame className="h-4 w-4 text-rose-400" />
                                    Top Audit Red Flags (SHAP Evidence)
                                </h3>
                                {detail.top_red_flags.length ? (
                                    <ul className="mt-3 space-y-2">
                                        {detail.top_red_flags.map((flag, idx) => (
                                            <li
                                                key={idx}
                                                className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-100"
                                            >
                                                <span className="mt-0.5 font-bold text-rose-400">#{idx + 1}</span>
                                                <span>{flag}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="mt-2 text-xs text-slate-400">
                                        No major positive fraud risk drivers detected.
                                    </p>
                                )}
                            </div>

                            {/* SHAP Diverging Bar Chart */}
                            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                                <div className="mb-2 flex items-center justify-between">
                                    <h3 className="text-sm font-semibold text-white">
                                        SHAP Risk Attribution (Top 10 Features)
                                    </h3>
                                    <span className="text-xs text-slate-400">
                                        Red = increases risk · Blue = decreases risk
                                    </span>
                                </div>
                                <ShapChart shapValues={detail.shap_values} maxItems={10} />
                            </div>

                            {/* Provider vs Peer Median Chart */}
                            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                                <div className="mb-2 flex items-center justify-between">
                                    <h3 className="text-sm font-semibold text-white">
                                        Billing Behavior vs. Peer Median (Multipliers)
                                    </h3>
                                    <span className="text-xs text-slate-400">
                                        1.0x = Dataset Median · Amber ≥ 3x
                                    </span>
                                </div>
                                <PeerComparisonChart
                                    features={detail.features}
                                    peerMedians={detail.peer_medians}
                                />
                            </div>
                        </>
                    ) : null}
                </div>
            </aside>
        </div>
    );
}
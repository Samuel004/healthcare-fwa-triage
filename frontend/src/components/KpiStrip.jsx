import { ShieldAlert, DollarSign, Activity, Target } from "lucide-react";
import { formatCompactCurrency, formatPercent } from "../utils/formatters";

export default function KpiStrip({ flaggedCount, totalExposure, metrics, loading }) {
    const xgb = metrics?.xgboost;
    const base = metrics?.baseline;

    const cards = [
        {
            label: "Flagged Providers (Critical + High)",
            value: loading ? "—" : flaggedCount.toLocaleString(),
            subtext: "Out of 5,410 Medicare providers",
            icon: ShieldAlert,
            accent: "text-rose-400 bg-rose-500/10 border-rose-500/20",
        },
        {
            label: "Expected Financial Exposure",
            value: loading ? "—" : formatCompactCurrency(totalExposure),
            subtext: "Sum of Fraud Prob × Total Reimbursed",
            icon: DollarSign,
            accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
        },
        {
            label: "Model PR-AUC (5-Fold CV)",
            value: loading || !xgb ? "—" : xgb.cv_pr_auc_mean.toFixed(3),
            subtext: xgb && base
                ? `vs. ${base.cv_pr_auc_mean.toFixed(3)} Baseline · ROC-AUC ${xgb.test_roc_auc.toFixed(3)}`
                : "Precision-Recall AUC",
            icon: Activity,
            accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
        },
        {
            label: "Precision @ 0.50 Threshold",
            value: loading || !xgb ? "—" : formatPercent(xgb["test_precision_at_0.5"], 1),
            subtext: xgb && base
                ? `vs. ${formatPercent(base["test_precision_at_0.5"], 1)} Baseline (lower false alarms)`
                : "Calibrated XGBoost precision",
            icon: Target,
            accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
        },
    ];

    return (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => {
                const Icon = card.icon;
                return (
                    <div
                        key={card.label}
                        className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                                    {card.label}
                                </p>
                                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-100">
                                    {card.value}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">{card.subtext}</p>
                            </div>
                            <div className={`rounded-lg border p-2.5 ${card.accent}`}>
                                <Icon className="h-5 w-5" />
                            </div>
                        </div>
                    </div>
                );
            })}
        </section>
    );
}
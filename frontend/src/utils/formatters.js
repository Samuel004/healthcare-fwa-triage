export function formatCurrency(value) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
        return "$0";
    }
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    }).format(Number(value));
}

export function formatCompactCurrency(value) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
        return "$0";
    }
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 1,
    }).format(Number(value));
}

export function formatPercent(value, decimals = 1) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
        return "0.0%";
    }
    return `${(Number(value) * 100).toFixed(decimals)}%`;
}

export const RISK_TIER_STYLES = {
    Critical: {
        badge: "bg-rose-500/15 text-rose-300 border border-rose-500/40",
        dot: "bg-rose-400",
        bar: "bg-rose-500",
    },
    High: {
        badge: "bg-orange-500/15 text-orange-300 border border-orange-500/40",
        dot: "bg-orange-400",
        bar: "bg-orange-500",
    },
    Medium: {
        badge: "bg-amber-500/15 text-amber-300 border border-amber-500/40",
        dot: "bg-amber-400",
        bar: "bg-amber-500",
    },
    Low: {
        badge: "bg-slate-700/60 text-slate-300 border border-slate-600/60",
        dot: "bg-slate-400",
        bar: "bg-slate-500",
    },
};

export function getRiskStyle(tier) {
    return RISK_TIER_STYLES[tier] || RISK_TIER_STYLES.Low;
}
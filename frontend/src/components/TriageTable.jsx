import { useMemo, useState } from "react";
import {
    Search,
    AlertTriangle,
    ArrowUpDown,
    ChevronLeft,
    ChevronRight,
    ChevronRight as RowArrow,
} from "lucide-react";
import { formatCurrency, formatPercent, getRiskStyle } from "../utils/formatters";

const TIERS = ["All", "Critical", "High", "Medium", "Low"];
const PAGE_SIZE = 25;

export default function TriageTable({
    providers,
    loading,
    selectedProviderId,
    onSelectProvider,
}) {
    const [search, setSearch] = useState("");
    const [riskTier, setRiskTier] = useState("All");
    const [anomalyOnly, setAnomalyOnly] = useState(false);
    const [sortBy, setSortBy] = useState("expected_recovery");
    const [sortDir, setSortDir] = useState("desc");
    const [page, setPage] = useState(1);

    const filteredAndSorted = useMemo(() => {
        const q = search.trim().toUpperCase();
        const filtered = providers.filter((p) => {
            if (riskTier !== "All" && p.risk_tier !== riskTier) return false;
            if (anomalyOnly && p.anomaly_flag !== 1) return false;
            if (q && !p.Provider.toUpperCase().includes(q)) return false;
            return true;
        });

        return [...filtered].sort((a, b) => {
            const valA = a[sortBy] ?? 0;
            const valB = b[sortBy] ?? 0;
            return sortDir === "asc" ? valA - valB : valB - valA;
        });
    }, [providers, search, riskTier, anomalyOnly, sortBy, sortDir]);

    const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const pageRows = filteredAndSorted.slice(
        (safePage - 1) * PAGE_SIZE,
        safePage * PAGE_SIZE
    );

    function handleSort(column) {
        setPage(1);
        if (sortBy === column) {
            setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
        } else {
            setSortBy(column);
            setSortDir("desc");
        }
    }

    function handleFilterChange(setter, value) {
        setPage(1);
        setter(value);
    }

    return (
        <section className="rounded-xl border border-slate-800 bg-slate-900/80 shadow-sm">
            {/* Filter & Search Toolbar */}
            <div className="flex flex-col gap-4 border-b border-slate-800 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    {TIERS.map((tier) => {
                        const active = riskTier === tier;
                        return (
                            <button
                                key={tier}
                                type="button"
                                onClick={() => handleFilterChange(setRiskTier, tier)}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${active
                                        ? "bg-sky-500 text-slate-950"
                                        : "border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
                                    }`}
                            >
                                {tier}
                            </button>
                        );
                    })}

                    <label className="ml-1 flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600">
                        <input
                            type="checkbox"
                            checked={anomalyOnly}
                            onChange={(e) => handleFilterChange(setAnomalyOnly, e.target.checked)}
                            className="h-3.5 w-3.5 accent-amber-400"
                        />
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                        Outliers Only
                    </label>
                </div>

                <div className="flex items-center gap-3">
                    <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => handleFilterChange(setSearch, e.target.value)}
                            placeholder="Search Provider ID (e.g. PRV52019)"
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                        />
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">
                        {filteredAndSorted.length.toLocaleString()} matches
                    </span>
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                    <thead>
                        <tr className="border-b border-slate-800 bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-3">Provider</th>
                            <th className="px-4 py-3">Risk Tier</th>
                            <th className="px-4 py-3">
                                <button
                                    type="button"
                                    onClick={() => handleSort("fraud_probability")}
                                    className="inline-flex items-center gap-1 hover:text-white"
                                >
                                    Fraud Prob <ArrowUpDown className="h-3.5 w-3.5" />
                                </button>
                            </th>
                            <th className="px-4 py-3">
                                <button
                                    type="button"
                                    onClick={() => handleSort("total_reimbursed")}
                                    className="inline-flex items-center gap-1 hover:text-white"
                                >
                                    Total Billed <ArrowUpDown className="h-3.5 w-3.5" />
                                </button>
                            </th>
                            <th className="px-4 py-3">
                                <button
                                    type="button"
                                    onClick={() => handleSort("expected_recovery")}
                                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                                >
                                    Expected Recovery <ArrowUpDown className="h-3.5 w-3.5" />
                                </button>
                            </th>
                            <th className="px-4 py-3">
                                <button
                                    type="button"
                                    onClick={() => handleSort("total_claims")}
                                    className="inline-flex items-center gap-1 hover:text-white"
                                >
                                    Claims <ArrowUpDown className="h-3.5 w-3.5" />
                                </button>
                            </th>
                            <th className="px-4 py-3">Anomaly</th>
                            <th className="px-4 py-3 text-right">Audit</th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-800/80">
                        {loading ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">
                                    Loading SIU triage queue...
                                </td>
                            </tr>
                        ) : pageRows.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">
                                    No providers match the current filters.
                                </td>
                            </tr>
                        ) : (
                            pageRows.map((p) => {
                                const style = getRiskStyle(p.risk_tier);
                                const isSelected = p.Provider === selectedProviderId;

                                return (
                                    <tr
                                        key={p.Provider}
                                        onClick={() => onSelectProvider(p.Provider)}
                                        className={`cursor-pointer transition hover:bg-slate-800/60 ${isSelected ? "bg-sky-500/10" : ""
                                            }`}
                                    >
                                        <td className="px-4 py-3 font-mono font-semibold text-white">
                                            {p.Provider}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
                                            >
                                                <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                                                {p.risk_tier}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800">
                                                    <div
                                                        className={`h-full ${style.bar}`}
                                                        style={{ width: `${Math.min(100, p.fraud_probability * 100)}%` }}
                                                    />
                                                </div>
                                                <span className="font-medium text-slate-200">
                                                    {formatPercent(p.fraud_probability)}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-slate-300">
                                            {formatCurrency(p.total_reimbursed)}
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-emerald-400">
                                            {formatCurrency(p.expected_recovery)}
                                        </td>
                                        <td className="px-4 py-3 text-slate-300">
                                            {p.total_claims.toLocaleString()}
                                        </td>
                                        <td className="px-4 py-3">
                                            {p.anomaly_flag === 1 ? (
                                                <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                                                    <AlertTriangle className="h-3 w-3" />
                                                    Outlier
                                                </span>
                                            ) : (
                                                <span className="text-xs text-slate-500">Normal</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-400">
                                                Inspect <RowArrow className="h-3.5 w-3.5" />
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
                <span>
                    Page <strong className="text-slate-200">{safePage}</strong> of{" "}
                    <strong className="text-slate-200">{totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-200 disabled:opacity-40"
                    >
                        <ChevronLeft className="h-3.5 w-3.5" /> Prev
                    </button>
                    <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-200 disabled:opacity-40"
                    >
                        Next <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>
        </section>
    );
}
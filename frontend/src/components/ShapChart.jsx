import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ReferenceLine,
    Cell,
} from "recharts";

function ShapTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    const isRiskUp = d.shap_value >= 0;

    return (
        <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs shadow-xl">
            <p className="font-semibold text-white">{d.label}</p>
            <p className="mt-1 text-slate-300">
                Provider value: <strong className="text-white">{d.value.toLocaleString()}</strong>
            </p>
            <p className="text-slate-400">
                Peer median: {d.peer_median.toLocaleString()}
                {d.ratio_to_median !== null ? ` (${d.ratio_to_median}x)` : ""}
            </p>
            <p className={`mt-1 font-semibold ${isRiskUp ? "text-rose-400" : "text-sky-400"}`}>
                SHAP impact: {isRiskUp ? "+" : ""}
                {d.shap_value.toFixed(3)} log-odds
            </p>
        </div>
    );
}

export default function ShapChart({ shapValues = [], maxItems = 10 }) {
    const topDrivers = shapValues.slice(0, maxItems);

    if (!topDrivers.length) {
        return (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
                No SHAP feature attributions available.
            </div>
        );
    }

    return (
        <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={topDrivers}
                    layout="vertical"
                    margin={{ top: 8, right: 20, left: 16, bottom: 8 }}
                >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                    <XAxis
                        type="number"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                        stroke="#334155"
                    />
                    <YAxis
                        type="category"
                        dataKey="label"
                        width={175}
                        tick={{ fill: "#cbd5e1", fontSize: 11 }}
                        stroke="#334155"
                    />
                    <Tooltip content={<ShapTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.08)" }} />
                    <ReferenceLine x={0} stroke="#64748b" strokeWidth={1.5} />
                    <Bar dataKey="shap_value" radius={[4, 4, 4, 4]}>
                        {topDrivers.map((entry) => (
                            <Cell
                                key={entry.feature}
                                fill={entry.shap_value >= 0 ? "#f43f5e" : "#38bdf8"}
                            />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
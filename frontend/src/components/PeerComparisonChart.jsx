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

const COMPARE_KEYS = [
    { key: "total_reimbursed", label: "Total Billed" },
    { key: "total_claims", label: "Total Claims" },
    { key: "avg_claim_reimbursed", label: "Avg Claim $" },
    { key: "reimbursed_per_bene", label: "Billed / Patient" },
    { key: "claims_per_bene", label: "Claims / Patient" },
    { key: "avg_diag_codes_per_claim", label: "Diag Codes / Claim" },
    { key: "claims_per_attending_physician", label: "Claims / Doctor" },
];

function PeerTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
        <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs shadow-xl">
            <p className="font-semibold text-white">{d.label}</p>
            <p className="mt-1 text-slate-200">
                Provider: <strong>{d.providerVal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
            </p>
            <p className="text-slate-400">
                Peer Median: {d.medianVal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </p>
            <p className="mt-1 font-semibold text-amber-300">
                {d.multiplier}x peer median
            </p>
        </div>
    );
}

export default function PeerComparisonChart({ features, peerMedians }) {
    if (!features || !peerMedians) return null;

    const data = COMPARE_KEYS.map(({ key, label }) => {
        const providerVal = Number(features[key] ?? 0);
        const medianVal = Number(peerMedians[key] ?? 0);
        const multiplier = medianVal > 0 ? Number((providerVal / medianVal).toFixed(2)) : 0;
        return {
            key,
            label,
            providerVal,
            medianVal,
            multiplier,
        };
    });

    return (
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={data}
                    layout="vertical"
                    margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
                >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                    <XAxis
                        type="number"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                        stroke="#334155"
                        tickFormatter={(v) => `${v}x`}
                    />
                    <YAxis
                        type="category"
                        dataKey="label"
                        width={130}
                        tick={{ fill: "#cbd5e1", fontSize: 11 }}
                        stroke="#334155"
                    />
                    <Tooltip content={<PeerTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.08)" }} />
                    <ReferenceLine
                        x={1}
                        stroke="#10b981"
                        strokeDasharray="4 4"
                        label={{ value: "1x Peer", fill: "#10b981", fontSize: 10, position: "top" }}
                    />
                    <Bar dataKey="multiplier" radius={[0, 4, 4, 0]}>
                        {data.map((entry) => (
                            <Cell
                                key={entry.key}
                                fill={entry.multiplier >= 3 ? "#f59e0b" : "#6366f1"}
                            />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
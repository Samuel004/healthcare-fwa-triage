import { useEffect, useState } from "react";
import { ShieldCheck, SlidersHorizontal, Table2, AlertCircle } from "lucide-react";
import { fetchMetrics, fetchProviders } from "./api/client";
import KpiStrip from "./components/KpiStrip";
import TriageTable from "./components/TriageTable";
import ProviderDrawer from "./components/ProviderDrawer";
import AuditSimulator from "./components/AuditSimulator";

export default function App() {
  const [activeTab, setActiveTab] = useState("queue");
  const [selectedProviderId, setSelectedProviderId] = useState(null);
  const [simulatorSeed, setSimulatorSeed] = useState(null);
  const [providersData, setProvidersData] = useState({
    total: 0,
    flagged_count: 0,
    total_exposure: 0,
    providers: [],
  });
  const [metricsPayload, setMetricsPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      setLoading(true);
      setError("");
      try {
        const [provRes, metricsRes] = await Promise.all([
          fetchProviders({ limit: 5410 }),
          fetchMetrics(),
        ]);
        if (!cancelled) {
          setProvidersData(provRes);
          setMetricsPayload(metricsRes);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to connect to FWA backend API.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleOpenInSimulator(detail) {
    setSimulatorSeed({
      providerId: detail.Provider,
      features: detail.features,
    });
    setSelectedProviderId(null);
    setActiveTab("simulator");
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                SIU Healthcare FWA Triage Console
              </h1>
              <p className="text-xs text-slate-400">
                Dual-Layer Fraud &amp; Anomaly Detection · Ranked by Expected Recovery
              </p>
            </div>
          </div>

          {/* View Switcher */}
          <nav className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("queue")}
              className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition ${activeTab === "queue"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <Table2 className="h-4 w-4" />
              Triage Queue
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("simulator")}
              className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition ${activeTab === "simulator"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Audit Simulator
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
            <span>
              <strong>Backend Connection Error:</strong> {error} (Make sure FastAPI is running on{" "}
              <code>127.0.0.1:8000</code>)
            </span>
          </div>
        )}

        <KpiStrip
          flaggedCount={providersData.flagged_count}
          totalExposure={providersData.total_exposure}
          metrics={metricsPayload?.metrics}
          loading={loading}
        />

        {activeTab === "queue" ? (
          <TriageTable
            providers={providersData.providers}
            loading={loading}
            selectedProviderId={selectedProviderId}
            onSelectProvider={setSelectedProviderId}
          />
        ) : (
          <AuditSimulator
            featureMedians={metricsPayload?.feature_medians}
            providers={providersData.providers}
            initialSeed={simulatorSeed}
          />
        )}
      </main>

      {/* Slide-Over Investigation Drawer */}
      <ProviderDrawer
        providerId={selectedProviderId}
        onClose={() => setSelectedProviderId(null)}
        onOpenInSimulator={handleOpenInSimulator}
      />
    </div>
  );
}
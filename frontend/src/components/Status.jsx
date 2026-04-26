import React, { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle, Database, Files, Layers, Loader2 } from "lucide-react";

export default function Status({ baseUrl }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`${baseUrl}/health`)
      .then(async (res) => {
        const payload = await res.json().catch(() => ({}));
        setStatus({ ok: res.ok, ...payload });
      })
      .catch(() => setStatus({ ok: false }))
      .finally(() => setLoading(false));
  }, [baseUrl]);

  const healthy = Boolean(status?.ok);

  return (
    <section className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-semibold text-white">
          <Activity className="text-emerald-300" />
          System status
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Quick operational health for the backend, retrieval stack, and indexed content.
        </p>
      </div>

      <div
        className={`rounded-[24px] border px-5 py-4 ${
          loading
            ? "border-white/10 bg-zinc-900/80 text-zinc-200"
            : healthy
              ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
              : "border-red-500/25 bg-red-500/10 text-red-100"
        }`}
      >
        {loading ? (
          <div className="flex items-center gap-3">
            <Loader2 className="animate-spin text-emerald-300" />
            <div>
              <p className="font-medium">Checking backend health</p>
              <p className="mt-1 text-sm text-zinc-400">Fetching system status and retrieval readiness.</p>
            </div>
          </div>
        ) : healthy ? (
          <div className="flex items-center gap-3">
            <CheckCircle className="text-emerald-300" />
            <div>
              <p className="font-medium">Backend API is healthy</p>
              <p className="mt-1 text-sm text-emerald-100/75">Retrieval and document metadata are available.</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <AlertTriangle className="text-red-300" />
            <div>
              <p className="font-medium">Backend is unreachable</p>
              <p className="mt-1 text-sm text-red-100/75">Check whether the API server is running and accepting requests.</p>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="ui-surface ui-pulse-soft rounded-2xl border border-white/10 bg-zinc-900/70 p-4"
            >
              <div className="mb-3 h-10 w-10 rounded-2xl bg-white/8" />
              <div className="h-3 w-24 rounded-full bg-white/8" />
              <div className="mt-3 h-5 w-20 rounded-full bg-white/10" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={Database} label="Vector backend" value={status?.vector_backend ?? "unknown"} />
          <MetricCard icon={Activity} label="Embedding model" value={status?.embedding_model ?? "unknown"} />
          <MetricCard icon={Files} label="Documents indexed" value={status?.documents_indexed ?? 0} />
          <MetricCard icon={Layers} label="Chunks indexed" value={status?.chunks_indexed ?? 0} />
        </div>
      )}

      <div className="rounded-[24px] border border-white/10 bg-zinc-900/70 p-5">
        <h3 className="text-lg font-semibold text-white">Current status summary</h3>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          {loading
            ? "Checking backend health..."
            : healthy
              ? "The backend is reachable and the retrieval stack is reporting indexed content. You can continue uploading documents and asking grounded questions."
              : "The UI cannot currently reach the backend. Until the API is available, uploads, retrieval, and chat responses may fail."}
        </p>
      </div>
    </section>
  );
}

function MetricCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4">
      <div className="mb-3 inline-flex rounded-2xl bg-emerald-500/10 p-3 text-emerald-300">
        <Icon size={18} />
      </div>
      <p className="text-sm text-zinc-400">{label}</p>
      <p className="mt-1 break-words text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

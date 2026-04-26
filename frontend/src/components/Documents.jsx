import React, { useEffect, useState } from "react";
import { Database, FileText, FolderOpen, Layers, Loader2, Sparkles, Trash2, Upload } from "lucide-react";

export default function Documents({ apiUrl, authHeaders, onUpload, onDocumentsChanged, onFeedback, onError }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [deletingSource, setDeletingSource] = useState("");

  const loadInventory = async () => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${apiUrl}/documents`);
      if (!res.ok) {
        throw new Error("Unable to load document inventory.");
      }
      const payload = await res.json();
      setData(payload);
    } catch (err) {
      const message = err.message || "Unable to load document inventory.";
      setError(message);
      onError?.(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, [apiUrl]);

  const safeData = data ?? {
    total_documents: 0,
    total_chunks: 0,
    sources: [],
    vector_backend: "unknown",
    embedding_model: "unknown",
    vector_db_path: "",
  };

  const handleDeleteDocument = async (source) => {
    const confirmed = window.confirm(`Delete "${source}" and remove it from retrieval?`);
    if (!confirmed) {
      return;
    }

    setDeletingSource(source);
    setError("");

    try {
      const response = await fetch(`${apiUrl}/documents/${encodeURIComponent(source)}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.detail || "Unable to delete document.");
      }

      await loadInventory();
      await onDocumentsChanged?.();
      onFeedback?.(payload.message || `${source} deleted.`);
    } catch (err) {
      const message = err.message || "Unable to delete document.";
      setError(message);
      onError?.(message);
    } finally {
      setDeletingSource("");
    }
  };

  if (loading && !data) {
    return (
      <section className="space-y-6">
        <div className="flex items-center gap-3 text-zinc-300">
          <Loader2 size={18} className="animate-spin text-emerald-300" />
          Loading document inventory...
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="ui-surface ui-pulse-soft rounded-2xl border border-white/10 bg-zinc-900/70 p-4"
            >
              <div className="mb-3 h-10 w-10 rounded-2xl bg-white/8" />
              <div className="h-3 w-20 rounded-full bg-white/8" />
              <div className="mt-3 h-6 w-24 rounded-full bg-white/10" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 xl:grid-cols-[1.25fr,0.85fr]">
          <div className="ui-surface ui-pulse-soft rounded-[24px] border border-white/10 bg-zinc-900/70 p-5">
            <div className="h-5 w-40 rounded-full bg-white/10" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-16 rounded-2xl bg-white/[0.05]" />
              ))}
            </div>
          </div>
          <div className="ui-surface ui-pulse-soft rounded-[24px] border border-white/10 bg-zinc-900/70 p-5">
            <div className="h-5 w-32 rounded-full bg-white/10" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-14 rounded-2xl bg-white/[0.05]" />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-semibold text-white">
            <FileText className="text-emerald-300" />
            Documents
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
            Review what is currently indexed, how much retrievable evidence is available, and which
            sources are powering grounded answers.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 text-xs text-zinc-300">
          {safeData.total_documents > 0 ? "Ready for retrieval" : "Waiting for first upload"}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard icon={FolderOpen} label="Documents" value={safeData.total_documents} />
        <StatCard icon={Layers} label="Chunks" value={safeData.total_chunks} />
        <StatCard icon={Database} label="Backend" value={safeData.vector_backend} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.25fr,0.85fr]">
        <div className="rounded-[24px] border border-white/10 bg-zinc-900/70 p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-white">Indexed sources</h3>
              <p className="mt-1 text-sm text-zinc-400">
                These files can be cited and used during retrieval.
              </p>
            </div>
            <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-300">
              {safeData.sources.length} source{safeData.sources.length === 1 ? "" : "s"}
            </span>
          </div>

          {safeData.sources.length > 0 ? (
            <div className="space-y-3">
              {safeData.sources.map((source, index) => (
                <div
                  key={`${source}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/5 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{source}</p>
                    <p className="mt-1 text-xs text-zinc-500">Available for grounding and citation</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
                      Indexed
                    </span>
                    <button
                      onClick={() => handleDeleteDocument(source)}
                      className="ui-press ui-focus inline-flex items-center gap-1 rounded-full border border-white/10 bg-zinc-800/80 px-3 py-1.5 text-[11px] font-medium text-zinc-300 hover:border-red-300/30 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={deletingSource === source}
                    >
                      {deletingSource === source ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyPanel
              icon={Sparkles}
              title="No documents indexed yet"
              body="Upload your first file to enable retrieval, confidence scoring, and source-backed answers."
              action={onUpload ? (
                <button
                  onClick={onUpload}
                  className="ui-press ui-focus mt-4 inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  <Upload size={16} />
                  Upload a document
                </button>
              ) : null}
            />
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-[24px] border border-white/10 bg-zinc-900/70 p-5">
            <h3 className="text-lg font-semibold text-white">Retrieval setup</h3>
            <div className="mt-4 space-y-3 text-sm text-zinc-300">
              <MetaRow label="Vector DB" value={safeData.vector_backend} />
              <MetaRow label="Embedding model" value={safeData.embedding_model} />
              <MetaRow label="Storage path" value={safeData.vector_db_path || "Managed by backend"} />
            </div>
          </div>

          <div className="rounded-[24px] border border-white/10 bg-zinc-950/70 p-5">
            <h3 className="text-lg font-semibold text-white">What good looks like</h3>
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              A healthy document set has diverse, well-structured sources and enough chunks to cover named
              entities, definitions, and explanatory context.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4">
      <div className="mb-3 inline-flex rounded-2xl bg-emerald-500/10 p-3 text-emerald-300">
        <Icon size={18} />
      </div>
      <p className="text-sm text-zinc-400">{label}</p>
      <p className="mt-1 break-words text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

function MetaRow({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/5 px-4 py-3">
      <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">{label}</p>
      <p className="mt-1 break-words text-sm text-white">{value}</p>
    </div>
  );
}

function EmptyPanel({ icon: Icon, title, body, action }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-5 text-center">
      <div className="mx-auto mb-3 inline-flex rounded-2xl bg-emerald-500/10 p-3 text-emerald-300">
        <Icon size={18} />
      </div>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-zinc-400">{body}</p>
      {action}
    </div>
  );
}

import { Brain, Database, FileText, Layers } from "lucide-react";

export default function SystemOverview({ documents }) {
  if (!documents?.loaded) {
    return (
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">System snapshot</h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="ui-surface ui-pulse-soft rounded-2xl border border-white/10 bg-zinc-900/70 px-4 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-white/8" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3 w-16 rounded-full bg-white/8" />
                  <div className="h-4 w-28 rounded-full bg-white/10" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  const metrics = [
    {
      icon: FileText,
      label: "Documents",
      value: documents.total_documents,
    },
    {
      icon: Layers,
      label: "Chunks",
      value: documents.total_chunks,
    },
    {
      icon: Database,
      label: "Store",
      value: documents.vector_backend,
    },
    {
      icon: Brain,
      label: "Embeddings",
      value: documents.embedding_model,
    },
  ];

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">System snapshot</h2>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ icon: Icon, label, value }) => (
          <div
            key={label}
            className="ui-surface ui-rise-in rounded-[18px] border border-white/10 bg-zinc-900/70 px-4 py-4"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-emerald-500/10 p-2.5 text-emerald-300">
                <Icon size={16} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">{label}</p>
                <p className="mt-1 truncate text-xl font-semibold text-white">{value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

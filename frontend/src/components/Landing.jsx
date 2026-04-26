import { ArrowRight, CheckCircle2, Clock3, MessagesSquare, Upload } from "lucide-react";

export default function Landing({ onUpload, documents, onStartChat }) {
  const hasDocuments = (documents?.total_documents ?? 0) > 0;
  const isLoading = !documents?.loaded;

  const actions = hasDocuments
    ? [
        "Open chat and ask one focused question",
        "Review the cited evidence before acting",
        "Upload another source if coverage feels thin",
      ]
    : [
        "Upload your first source file",
        "Wait for indexing to finish",
        "Ask a grounded question from the chat view",
      ];

  return (
    <section className="ui-rise-in rounded-[22px] border border-white/10 bg-zinc-900/70 p-6 md:p-7">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_360px]">
        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">
              Workspace
            </p>
            <h1 className="max-w-4xl text-3xl font-semibold leading-tight text-white md:text-[2.65rem]">
              {hasDocuments
                ? "Documents indexed and ready for grounded work."
                : "Add a source to start using the workspace."}
            </h1>
            <p className="max-w-2xl text-sm leading-7 text-zinc-300 md:text-[15px]">
              {hasDocuments
                ? "Use chat to pull answers from indexed material, inspect the evidence, and move through document review with less friction."
                : "This workspace is designed for document-backed answers, evidence review, and repeatable support workflows."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={hasDocuments ? onStartChat : onUpload}
              className="ui-press ui-focus inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
              disabled={isLoading}
            >
              {hasDocuments ? <MessagesSquare size={16} /> : <Upload size={16} />}
              {isLoading ? "Preparing workspace..." : hasDocuments ? "Open chat" : "Upload document"}
            </button>

            <button
              onClick={onUpload}
              className="ui-press ui-focus inline-flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-800/80 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:border-white/20 hover:bg-zinc-800"
              disabled={isLoading}
            >
              {hasDocuments ? "Add another file" : "Browse uploads"}
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <SignalCard icon={CheckCircle2} label="Grounded" body="Answers stay tied to retrieved evidence." />
            <SignalCard icon={MessagesSquare} label="Usable" body="Chat history and recent conversations stay accessible." />
            <SignalCard icon={Clock3} label="Fast" body="Key status and next actions are easy to scan." />
          </div>
        </div>

        <aside className="rounded-[20px] border border-white/10 bg-zinc-950/70 p-5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">
            Next steps
          </p>
          <div className="mt-4 rounded-[18px] border border-white/10 bg-zinc-900/80 p-4">
            <p className="text-base font-semibold text-white">
              {hasDocuments ? "Ask a specific question" : "Prepare the first document"}
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              {hasDocuments
                ? "Questions work best when they name the entity, section, obligation, or comparison you want to find."
                : "Once a file is indexed, the workspace can retrieve evidence, explain confidence, and cite the supporting source."}
            </p>
          </div>

          <div className="mt-4 space-y-2">
            {actions.map((step, index) => (
              <div
                key={step}
                className="flex items-center gap-3 rounded-[16px] border border-white/10 bg-zinc-900/70 px-3 py-3"
              >
                <span className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-sm text-zinc-200">{step}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

function SignalCard({ icon: Icon, label, body }) {
  return (
    <div className="rounded-[18px] border border-white/10 bg-zinc-900/75 p-4">
      <div className="mb-3 inline-flex rounded-xl bg-emerald-500/10 p-2.5 text-emerald-300">
        <Icon size={16} />
      </div>
      <p className="text-sm font-semibold text-white">{label}</p>
      <p className="mt-1 text-sm leading-6 text-zinc-400">{body}</p>
    </div>
  );
}

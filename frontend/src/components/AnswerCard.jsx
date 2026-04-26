function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getSearchTerms(question = "") {
  return Array.from(
    new Set(
      question
        .toLowerCase()
        .match(/[a-z0-9]+/g)
        ?.filter((term) => term.length > 2) || [],
    ),
  ).slice(0, 8);
}

function highlightText(text, terms) {
  if (!text || terms.length === 0) {
    return text;
  }

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
  const parts = text.split(pattern);

  return parts.map((part, index) =>
    terms.includes(part.toLowerCase()) ? (
      <mark
        key={`${part}-${index}`}
        className="rounded bg-emerald-500/15 px-1 text-emerald-100"
      >
        {part}
      </mark>
    ) : (
      <span key={`${part}-${index}`}>{part}</span>
    ),
  );
}

function explainEvidence(evidenceChunks) {
  if (!evidenceChunks?.length) {
    return "No supporting chunks were retrieved for this answer.";
  }

  const sources = Array.from(new Set(evidenceChunks.map((chunk) => chunk.source)));
  const strongest = evidenceChunks[0];
  return `Grounded in ${evidenceChunks.length} retrieved chunks from ${sources.join(
    ", ",
  )}. The strongest match scored ${strongest.score.toFixed(2)}.`;
}

export default function AnswerCard({
  answer,
  confidence,
  confidence_reason,
  sources,
  requires_escalation,
  retrieval_score,
  evidence_chunks,
  question,
}) {
  const confidenceStyles = {
    high: "border-green-700 bg-green-900/30 text-green-400",
    medium: "border-amber-700 bg-amber-900/30 text-amber-300",
    low: "border-orange-700 bg-orange-900/30 text-orange-400",
    none: "border-red-700 bg-red-900/30 text-red-300",
  };

  const terms = getSearchTerms(question);

  return (
    <div className="ui-surface ui-rise-in space-y-5 rounded-[26px] border border-white/10 bg-zinc-900/75 p-5 shadow-[0_12px_36px_rgba(0,0,0,0.22)]">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Grounded answer</p>
        <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-zinc-100">{answer}</p>
      </div>

      {sources?.length > 0 && (
        <div className="rounded-2xl border border-white/8 bg-zinc-950/70 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-500">Sources</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {sources.map((source) => (
              <span
                key={source}
                className="rounded-full border border-white/10 bg-zinc-800/80 px-2.5 py-1 text-xs text-zinc-300"
              >
                {source}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 text-xs md:grid-cols-[minmax(0,1.2fr)_auto_auto] md:items-start">
        <div>
          <span
            className={`inline-flex rounded-full border px-2.5 py-1 ${
              confidenceStyles[confidence] || confidenceStyles.none
            }`}
          >
            Confidence: {confidence}
          </span>
          {confidence_reason && (
            <p className="mt-2 max-w-sm text-xs leading-5 text-zinc-400">{confidence_reason}</p>
          )}
        </div>

        <span className="rounded-full border border-white/10 bg-zinc-800/80 px-3 py-1.5 text-zinc-300">
          Retrieval score: {(retrieval_score ?? 0).toFixed(2)}
        </span>

        <div className="space-y-2 text-right">
          {requires_escalation && <span className="block text-red-300">Escalation recommended</span>}
        </div>
      </div>

      <div className="ui-surface rounded-[22px] border border-white/10 bg-zinc-950/70 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">Why this answer?</h3>
            <p className="mt-1 text-xs text-zinc-400">{explainEvidence(evidence_chunks)}</p>
          </div>
          <span className="rounded-full border border-white/10 bg-zinc-800/80 px-2.5 py-1 text-[11px] text-zinc-300">
            Top {evidence_chunks?.length ?? 0} chunks
          </span>
        </div>

        <div className="space-y-2">
          {evidence_chunks?.map((chunk) => (
            <div
              key={`${chunk.source}-${chunk.chunk_id}`}
              className="ui-surface rounded-2xl border border-white/8 bg-zinc-900/80 p-3"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-zinc-300">
                  <span className="font-medium text-zinc-100">{chunk.source}</span>
                  <span className="ml-2 text-zinc-500">
                    chunk {chunk.chunk_id + 1}
                    {chunk.total_chunks ? ` of ${chunk.total_chunks}` : ""}
                  </span>
                </div>
                <span className="rounded-full bg-zinc-800/80 px-2 py-1 text-zinc-300">
                  Similarity {chunk.score.toFixed(2)}
                </span>
              </div>

              <p className="line-clamp-3 text-sm leading-7 text-zinc-300">
                {highlightText(chunk.snippet || chunk.text, terms)}
              </p>
            </div>
          ))}

          {!evidence_chunks?.length && (
            <div className="rounded-2xl border border-dashed border-white/10 p-3 text-sm text-zinc-400">
              No chunk evidence available for this response.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

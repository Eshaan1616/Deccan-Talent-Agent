import CandidateCard from "./CandidateCard";

export default function ResultsList({ candidates, jobSummary, loading }) {
  if (loading) {
    return (
      <div className="rounded-xl border border-white/10 bg-zinc-900/80 p-6 text-sm text-zinc-300 shadow-sm">
        Analyzing candidates...
      </div>
    );
  }

  if (!candidates?.length) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 bg-zinc-900/60 p-6 text-center shadow-sm">
        <h3 className="text-base font-semibold text-white">No matches yet</h3>
        <p className="mt-2 text-sm text-zinc-400">
          Paste a job description and run matching to see ranked candidates.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {candidates.map((candidate) => (
        <CandidateCard
          key={`${candidate.name}-${candidate.final_score}`}
          candidate={candidate}
          jobSummary={jobSummary}
        />
      ))}
    </div>
  );
}

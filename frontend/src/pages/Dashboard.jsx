import { useState } from "react";
import { Briefcase, CheckCircle2 } from "lucide-react";

import JobInput from "../components/JobInput";
import ResultsList from "../components/ResultsList";
import RunButton from "../components/RunButton";
import { createJob, runMatching } from "../services/talentApi";

const SAMPLE_JD =
  "Role: Backend Engineer\nNeed Python, FastAPI, SQL, Docker, and AWS. 3+ years experience.";

export default function Dashboard() {
  const [jobText, setJobText] = useState(SAMPLE_JD);
  const [jobSummary, setJobSummary] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRunMatching = async () => {
    if (!jobText.trim() || loading) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const job = await createJob(jobText.trim());
      const result = await runMatching(job.id);
      setJobSummary(result.job_summary);
      setCandidates(result.top_candidates || []);
    } catch (err) {
      setError(err.message || "Unable to run candidate matching.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-6 text-white sm:px-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <header className="rounded-xl border border-white/10 bg-zinc-900/80 p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-950/70 px-3 py-1 text-xs font-medium text-zinc-300">
                <Briefcase size={14} className="text-emerald-300" />
                Recruiting workspace
              </div>
              <h1 className="text-3xl font-semibold tracking-normal text-white">
                Talent Scouting Dashboard
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
                Parse a job description, rank available candidates, and review outreach-ready fit signals.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-sm text-emerald-100">
              <CheckCircle2 size={15} />
              Local MVP
            </div>
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.75fr)]">
          <div className="space-y-4">
            <JobInput value={jobText} onChange={setJobText} disabled={loading} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <RunButton
                loading={loading}
                disabled={!jobText.trim()}
                onClick={handleRunMatching}
              />
              {loading && <p className="text-sm text-zinc-400">Analyzing candidates...</p>}
            </div>
          </div>

          <aside className="rounded-xl border border-white/10 bg-zinc-900/80 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-white">Job summary</h2>
            {jobSummary ? (
              <div className="mt-4 space-y-4">
                <SummaryRow label="Role" value={jobSummary.role} />
                <SummaryRow label="Experience" value={`${jobSummary.experience_required || 0} years`} />
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">Skills</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {jobSummary.skills?.length ? (
                      jobSummary.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full border border-white/10 bg-zinc-950/70 px-2.5 py-1 text-xs text-zinc-300"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-zinc-500">No skills detected</span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm leading-6 text-zinc-400">
                Your parsed role, required skills, and experience target will appear here after matching.
              </p>
            )}
          </aside>
        </section>

        {error && (
          <div className="rounded-xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm text-red-100">
            {error}
          </div>
        )}

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-white">Candidate results</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Ranked by final score with skill gaps, explanation, and outreach preview.
            </p>
          </div>
          <ResultsList candidates={candidates} jobSummary={jobSummary} loading={loading} />
        </section>
      </div>
    </main>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-zinc-100">{value || "Not detected"}</p>
    </div>
  );
}

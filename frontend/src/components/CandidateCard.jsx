import { MessageSquare, Sparkles, Target, TrendingUp } from "lucide-react";

import StatusBadge from "./StatusBadge";

function formatScore(value) {
  return `${Math.round((value || 0) * 100)}%`;
}

function SkillList({ label, skills, tone }) {
  const toneClass =
    tone === "good"
      ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
      : "border-red-400/20 bg-red-400/10 text-red-100";

  return (
    <div>
      <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <div className="flex flex-wrap gap-2">
        {skills?.length ? (
          skills.map((skill) => (
            <span key={skill} className={`rounded-full border px-2.5 py-1 text-xs ${toneClass}`}>
              {skill}
            </span>
          ))
        ) : (
          <span className="text-sm text-zinc-500">None</span>
        )}
      </div>
    </div>
  );
}

function buildOutreach(jobSummary, candidate) {
  const skills = candidate.matched_skills?.slice(0, 3) || [];
  const skillsText = skills.length ? skills.join(", ") : "your background";
  const role = jobSummary?.role || "this role";
  const name = candidate.name || "there";

  let response = "Thanks for reaching out, but this doesn't seem like the right fit.";
  if (candidate.interest_score >= 0.8) {
    response = "This looks interesting, I'd love to know more.";
  } else if (candidate.interest_score >= 0.4) {
    response = "Sounds good, but I'd need more details before deciding.";
  }

  return {
    message: `Hi ${name}, I came across your experience in ${skillsText}. We have a ${role} role that aligns with your background. Would you be open to exploring this opportunity?`,
    response,
  };
}

export default function CandidateCard({ candidate, jobSummary }) {
  const outreach = buildOutreach(jobSummary, candidate);

  return (
    <article className="rounded-xl border border-white/10 bg-zinc-900/80 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-xl font-semibold text-white">{candidate.name}</h3>
            <StatusBadge status={candidate.status} />
          </div>
          {candidate.reason && <p className="mt-1 text-sm text-red-200">{candidate.reason}</p>}
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Score icon={Target} label="Match" value={candidate.match_score} />
        <Score icon={Sparkles} label="Interest" value={candidate.interest_score} />
        <Score icon={TrendingUp} label="Final" value={candidate.final_score} />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <SkillList label="Matched skills" skills={candidate.matched_skills} tone="good" />
        <SkillList label="Missing skills" skills={candidate.missing_skills} tone="bad" />
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-zinc-950/60 p-4">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">Explanation</p>
        <p className="mt-2 text-sm leading-6 text-zinc-300">{candidate.explanation}</p>
      </div>

      <div className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.06] p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <MessageSquare size={16} className="text-emerald-300" />
          Outreach preview
        </div>
        <div className="space-y-3 text-sm leading-6">
          <p className="text-zinc-300">
            <span className="font-medium text-zinc-100">Recruiter:</span> {outreach.message}
          </p>
          <p className="text-zinc-300">
            <span className="font-medium text-zinc-100">Candidate:</span> {outreach.response}
          </p>
        </div>
      </div>
    </article>
  );
}

function Score({ icon: Icon, label, value }) {
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/60 px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-zinc-500">
        <Icon size={13} className="text-zinc-400" />
        {label}
      </div>
      <p className="mt-0.5 text-xl font-semibold leading-tight text-white">{formatScore(value)}</p>
    </div>
  );
}

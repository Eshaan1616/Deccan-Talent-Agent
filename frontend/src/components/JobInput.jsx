export default function JobInput({ value, onChange, disabled }) {
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900/80 p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-white">Job description</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Paste the role requirements and skills you want to match against.
        </p>
      </div>

      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        rows={10}
        className="ui-focus w-full resize-none rounded-xl border border-white/10 bg-zinc-950/70 p-4 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-60"
        placeholder="Role: Backend Engineer&#10;Need Python, FastAPI, SQL, Docker. 3+ years experience."
      />
    </div>
  );
}

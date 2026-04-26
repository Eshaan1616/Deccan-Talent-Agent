const styles = {
  "Highly Recommended": "border-emerald-400/25 bg-emerald-400/10 text-emerald-200",
  Consider: "border-amber-400/25 bg-amber-400/10 text-amber-200",
  "Not Suitable": "border-red-400/25 bg-red-400/10 text-red-200",
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${
        styles[status] || "border-white/10 bg-zinc-800 text-zinc-300"
      }`}
    >
      {status || "Pending"}
    </span>
  );
}

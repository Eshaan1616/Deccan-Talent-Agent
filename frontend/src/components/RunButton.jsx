import { Loader2, Search } from "lucide-react";

export default function RunButton({ loading, disabled, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="ui-press ui-focus inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 shadow-sm hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
    >
      {loading ? <Loader2 size={17} className="animate-spin" /> : <Search size={17} />}
      {loading ? "Analyzing candidates..." : "Run Matching"}
    </button>
  );
}

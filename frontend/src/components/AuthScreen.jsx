import { useState } from "react";
import { Loader2, Lock, Sparkles } from "lucide-react";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/${mode}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.detail || "Authentication failed.");
      }

      onAuthenticated(payload);
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-10 text-white">
      <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-[1fr,420px]">
        <div className="ui-rise-in rounded-[22px] border border-white/10 bg-zinc-900/70 p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-800/80 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-300">
            <Sparkles size={14} className="text-zinc-400" />
            Workspace access
          </div>
          <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-tight text-white">
            Sign in to continue working with your documents and saved chats.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-300 md:text-base">
            Your account keeps conversations attached to you, so the workspace can restore context and history when you return.
          </p>
        </div>

        <div className="ui-rise-in rounded-[22px] border border-white/10 bg-zinc-900/75 p-6">
          <div className="mb-6 flex gap-2 rounded-2xl border border-white/10 bg-zinc-800/70 p-1">
            {["login", "signup"].map((value) => (
              <button
                key={value}
                onClick={() => {
                  setMode(value);
                  setError("");
                }}
                className={`ui-press ui-focus flex-1 rounded-xl px-4 py-2.5 text-sm font-medium ${
                  mode === value ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400" : "text-zinc-300"
                }`}
                type="button"
              >
                {value === "login" ? "Login" : "Sign up"}
              </button>
            ))}
          </div>

          <form className="space-y-4" onSubmit={submit}>
            <div>
              <label className="mb-2 block text-sm text-zinc-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="ui-focus w-full rounded-2xl border border-white/10 bg-zinc-800/80 px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-500"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-zinc-300">Password</label>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="ui-focus w-full rounded-2xl border border-white/10 bg-zinc-800/80 px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-500"
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </div>

            {error && (
              <div className="rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="ui-press ui-focus inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting}
            >
              {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
              {mode === "login" ? "Login" : "Create account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

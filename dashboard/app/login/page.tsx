"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Rain from "../Rain";
import { createClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";

function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState(params.get("error") ?? "");

  if (!supabaseEnabled) {
    return <p className="bars">Supabase Auth isn&apos;t configured. This dashboard uses the access-key mode. <a href="/">Back</a></p>;
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const next = params.get("next") ?? "/";
    const { error } = await createClient()!.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setState("error");
      setMsg(error.message);
    } else setState("sent");
  };

  return (
    <form onSubmit={send} className="login">
      <input className="key" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
      <button className="gbtn big" data-text="SEND MAGIC LINK" disabled={state === "sending"}>
        {state === "sending" ? "SUMMONING…" : "SEND MAGIC LINK"}
      </button>
      {state === "sent" && <p className="bars">🩸 Check your inbox. The link opens the control room.</p>}
      {msg && <p className="err">✖ {msg}</p>}
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="boot">
      <Rain />
      <div className="panda">🐼</div>
      <h1 className="glitch" data-text="PANDAFORGE // SIGN IN">PANDAFORGE // SIGN IN</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}

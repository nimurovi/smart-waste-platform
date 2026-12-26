"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { authPost } from "./account-actions";

function GoogleIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.07 5.07 0 0 1-2.2 3.32v2.77h3.57c2.09-1.92 3.27-4.74 3.27-8.1z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.15a11 11 0 0 0 0 9.86z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1 11 11 0 0 0 2.15 7.07l3.69 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
  </svg>;
}

export function AuthForm({ register, notice, oauthError }: {
  register: boolean; notice: string; oauthError: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState("");
  const reduce = useReducedMotion();

  async function emailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "");
    const email = value("email").trim().toLowerCase();
    const password = value("password");
    const name = value("name").trim();
    const phone = value("phone").trim();
    if (!email || !password.trim() || (register && !name)) {
      setError("Please complete every field."); return;
    }
    setPending("email");
    setError("");
    try {
      const response = await authPost(register ? "sign-up/email" : "sign-in/email",
        register ? { email, password, name, phone } : { email, password });
      if (!response.ok) {
        setError(response.status === 429 ? "Too many attempts. Please wait and try again."
          : response.status === 403 ? "Account access is unavailable. Contact your administrator."
          : register ? "Could not create this account. Check your information or try logging in."
          : "Could not log in. Check your email and password.");
        setPending(null); return;
      }
      window.location.replace("/account?welcome=" + (register ? "new" : "back"));
    } catch {
      setPending(null); setError("The sign-in service is unavailable. Please try again.");
    }
  }

  async function google() {
    setPending("google");
    setError("");
    try {
      const origin = window.location.origin;
      const response = await authPost("sign-in/social", {
        provider: "google", callbackURL: origin + "/account?welcome=back",
        errorCallbackURL: origin + "/login", disableRedirect: true,
      });
      if (!response.ok) throw new Error();
      const url = new URL((await response.json()).url);
      if (url.origin !== "https://accounts.google.com") throw new Error();
      window.location.assign(url.href);
    } catch {
      setPending(null); setError("Google login is unavailable. Please try again or use email.");
    }
  }

  return <motion.section className="auth-form" initial={false}
    animate={{ y: 0 }} transition={{ duration: reduce ? 0 : 0.18 }}>
    <h1>{register ? "Create your account" : "Welcome back"}</h1>
    <p className="description">{register ? "Register as a customer for your home or business." : "Log in to your Smart Waste account."}</p>
    {(error || notice) && <p role="status" className={error || oauthError ? "notice bad" : "notice"}>{error || notice}</p>}
    <motion.button whileTap={reduce ? undefined : { scale: 0.985 }} type="button" disabled={!!pending}
      onClick={google} className="btn outline-btn w-full">
      <GoogleIcon />{pending === "google" ? "Connecting…" : "Continue with Google"}
    </motion.button>
    <div className="split">or {register ? "register" : "log in"} with email</div>
    <form method="post" onSubmit={emailSubmit} className="form-stack">
      {register && <>
        <label>Full name<span className="field"><UserRound />
          <input name="name" autoComplete="name" maxLength={100} required placeholder="Your full name" /></span></label>
        <label>Phone number<span className="field"><Phone />
          <input name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9]{7,15}" title="7 to 15 digits, optionally starting with +" required placeholder="Your phone number" /></span></label>
      </>}
      <label>Email address<span className="field"><Mail />
        <input type="email" name="email" autoComplete="email" required placeholder="you@example.com" />
      </span></label>
      <div><label htmlFor="password">Password</label><div className="field"><LockKeyhole />
        <input type={visible ? "text" : "password"} name="password" id="password" required
          minLength={register ? 8 : undefined} maxLength={128}
          placeholder={register ? "At least 8 characters" : "Enter your password"}
          autoComplete={register ? "new-password" : "current-password"} />
        <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div></div>
      <button className="btn primary w-full" disabled={!!pending}>
        {pending === "email" ? "Please wait…" : register ? "Create account" : "Log in"} <ArrowRight size={18} />
      </button>
    </form>
    <p className="switch">{register ? "Already have an account? " : "New to Smart Waste? "}
      <Link href={register ? "/login" : "/register"}>{register ? "Log in" : "Create account"}</Link></p>
  </motion.section>;
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Mail, Lock, User, Building2, ChevronRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { signIn, signUp } from "@/lib/auth";
import type { UserRole } from "@/types";

export function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [role, setRole] = useState<UserRole>("worker");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
    businessId: "",
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "login") {
        const profile = await signIn(form.email, form.password);
        router.push(profile.role === "owner" ? "/owner" : "/worker");
      } else {
        if (!form.displayName.trim()) {
          setError("Please enter your name.");
          return;
        }
        const profile = await signUp(
          form.email,
          form.password,
          form.displayName,
          role,
          role === "worker" ? form.businessId || undefined : undefined
        );
        router.push(profile.role === "owner" ? "/owner" : "/worker");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      if (msg.includes("email-already-in-use")) setError("Email already in use.");
      else if (msg.includes("wrong-password") || msg.includes("invalid-credential"))
        setError("Invalid email or password.");
      else if (msg.includes("user-not-found")) setError("No account found with this email.");
      else if (msg.includes("weak-password")) setError("Password must be at least 6 characters.");
      else setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex flex-col items-center justify-center p-4">
      {/* Logo */}
      <div className="mb-8 flex flex-col items-center gap-3">
        <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
          <MapPin size={32} className="text-white" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Shift Tracker</h1>
          <p className="text-sm text-gray-500 mt-0.5">Real-time workforce management</p>
        </div>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-xl shadow-gray-100 border border-gray-100 overflow-hidden">
        {/* Tabs */}
        <div className="flex border-b border-gray-100">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(""); }}
              className={`flex-1 py-4 text-sm font-semibold transition-colors ${
                mode === m
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              {m === "login" ? "Sign In" : "Create Account"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {/* Role selector (signup only) */}
          {mode === "signup" && (
            <div className="flex gap-3">
              {(["worker", "owner"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                    role === r
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                >
                  {r === "owner" ? <Building2 size={20} /> : <User size={20} />}
                  <span className="text-xs font-semibold capitalize">{r === "owner" ? "Business Owner" : "Worker"}</span>
                </button>
              ))}
            </div>
          )}

          {/* Name (signup only) */}
          {mode === "signup" && (
            <Input
              label="Full Name"
              name="displayName"
              placeholder="John Smith"
              value={form.displayName}
              onChange={handleChange}
              icon={<User size={16} />}
              required
            />
          )}

          <Input
            label="Email Address"
            name="email"
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            icon={<Mail size={16} />}
            required
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">Password</label>
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                <Lock size={16} />
              </div>
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={form.password}
                onChange={handleChange}
                required
                minLength={6}
                className="w-full rounded-xl border border-gray-200 bg-white pl-10 pr-10 py-2.5 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Business ID for workers */}
          {mode === "signup" && role === "worker" && (
            <Input
              label="Owner Business ID (optional)"
              name="businessId"
              placeholder="Ask your employer for this ID"
              value={form.businessId}
              onChange={handleChange}
              icon={<Building2 size={16} />}
            />
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <Button type="submit" fullWidth loading={loading} size="lg" className="mt-1">
            {mode === "login" ? "Sign In" : "Create Account"}
            <ChevronRight size={16} />
          </Button>
        </form>
      </div>

      <p className="mt-6 text-xs text-gray-400 text-center max-w-xs">
        Location data is only shared during active shifts and is kept private and secure.
      </p>
    </div>
  );
}

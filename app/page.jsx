"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Home,
  Loader2,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabaseClient";

const statusOptions = ["New", "Contacted", "Interested", "Closed"];

function classNames(...classes) {
  return classes.filter(Boolean).join(" ");
}

function toLocalISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayISO() {
  return toLocalISODate(new Date());
}

function formatDate(dateString) {
  if (!dateString) return "No date";
  const date = new Date(`${dateString}T12:00:00`);
  return date.toLocaleDateString("en-AE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("971")) return digits;
  if (digits.startsWith("0")) return `971${digits.slice(1)}`;
  return digits;
}

function statusBadge(status) {
  const map = {
    New: "bg-blue-500/15 text-blue-200 border-blue-500/20",
    Contacted: "bg-amber-500/15 text-amber-200 border-amber-500/20",
    Interested: "bg-emerald-500/15 text-emerald-200 border-emerald-500/20",
    Closed: "bg-purple-500/15 text-purple-200 border-purple-500/20",
  };
  return map[status] || "bg-zinc-500/15 text-zinc-200 border-zinc-500/20";
}

function dbToLead(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    phone: row.phone,
    budget: row.budget || "",
    interest: row.interest || "",
    source: row.source || "Manual",
    followUpDate: row.follow_up_date,
    status: row.status || "New",
    notes: row.notes || "",
    createdAt: row.created_at,
  };
}

export default function BrokerPulseApp() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");

  const [leads, setLeads] = useState([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [sortMode, setSortMode] = useState("followUpAsc");
  const [form, setForm] = useState({
    name: "",
    phone: "",
    budget: "",
    interest: "",
    source: "WhatsApp",
    followUpDate: todayISO(),
    status: "New",
    notes: "",
  });

  useEffect(() => {
    async function loadSession() {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      setAuthLoading(false);
    }

    loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      fetchLeads();
    } else {
      setLeads([]);
    }
  }, [session?.user?.id]);

  async function fetchLeads() {
    setLeadsLoading(true);

    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .order("follow_up_date", { ascending: true });

    if (error) {
      alert(error.message);
      setLeadsLoading(false);
      return;
    }

    setLeads((data || []).map(dbToLead));
    setLeadsLoading(false);
  }

  async function handleAuth(event) {
    event.preventDefault();
    setAuthError("");
    setAuthMessage("");
    setAuthLoading(true);

    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError("Enter email and password.");
      setAuthLoading(false);
      return;
    }

    if (authMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: authEmail.trim(),
        password: authPassword,
      });

      if (error) {
        setAuthError(error.message);
      } else if (data.session) {
        setAuthMessage("Account created. You are now logged in.");
      } else {
        setAuthMessage("Account created. Check your email to confirm login if Supabase asks for confirmation.");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });

      if (error) {
        setAuthError(error.message);
      }
    }

    setAuthLoading(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setLeads([]);
  }

  const sources = useMemo(() => {
    const unique = new Set(leads.map((lead) => lead.source).filter(Boolean));
    return ["All", ...Array.from(unique)];
  }, [leads]);

  const stats = useMemo(() => {
    const today = todayISO();
    return {
      total: leads.length,
      dueToday: leads.filter((lead) => lead.followUpDate <= today && lead.status !== "Closed").length,
      interested: leads.filter((lead) => lead.status === "Interested").length,
      closed: leads.filter((lead) => lead.status === "Closed").length,
    };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();

    return leads
      .filter((lead) => {
        const matchesQuery =
          !q ||
          [lead.name, lead.phone, lead.budget, lead.interest, lead.source, lead.notes]
            .join(" ")
            .toLowerCase()
            .includes(q);

        const matchesStatus = statusFilter === "All" || lead.status === statusFilter;
        const matchesSource = sourceFilter === "All" || lead.source === sourceFilter;

        return matchesQuery && matchesStatus && matchesSource;
      })
      .sort((a, b) => {
        if (sortMode === "followUpAsc") return a.followUpDate.localeCompare(b.followUpDate);
        if (sortMode === "followUpDesc") return b.followUpDate.localeCompare(a.followUpDate);
        if (sortMode === "newest") return b.createdAt.localeCompare(a.createdAt);
        return 0;
      });
  }, [leads, query, statusFilter, sourceFilter, sortMode]);

  async function addLead(event) {
    event.preventDefault();

    if (!session?.user?.id) {
      alert("Login first.");
      return;
    }

    if (!form.name.trim() || !form.phone.trim() || !form.followUpDate) {
      alert("Add name, phone, and follow-up date.");
      return;
    }

    setSaving(true);

    const payload = {
      user_id: session.user.id,
      name: form.name.trim(),
      phone: form.phone.trim(),
      budget: form.budget.trim(),
      interest: form.interest.trim(),
      source: form.source.trim() || "Manual",
      follow_up_date: form.followUpDate,
      status: form.status,
      notes: form.notes.trim(),
    };

    const { data, error } = await supabase.from("leads").insert(payload).select("*").single();

    if (error) {
      alert(error.message);
      setSaving(false);
      return;
    }

    setLeads((current) => [dbToLead(data), ...current]);
    setForm({
      name: "",
      phone: "",
      budget: "",
      interest: "",
      source: "WhatsApp",
      followUpDate: todayISO(),
      status: "New",
      notes: "",
    });
    setSaving(false);
  }

  async function updateLead(id, patch) {
    const dbPatch = {};
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.followUpDate !== undefined) dbPatch.follow_up_date = patch.followUpDate;

    setLeads((current) => current.map((lead) => (lead.id === id ? { ...lead, ...patch } : lead)));

    const { error } = await supabase.from("leads").update(dbPatch).eq("id", id);

    if (error) {
      alert(error.message);
      fetchLeads();
    }
  }

  async function deleteLead(id) {
    const previous = leads;
    setLeads((current) => current.filter((lead) => lead.id !== id));

    const { error } = await supabase.from("leads").delete().eq("id", id);

    if (error) {
      alert(error.message);
      setLeads(previous);
    }
  }

  function openWhatsApp(lead) {
    const phone = normalizePhone(lead.phone);
    const message = encodeURIComponent(
      `Hi ${lead.name}, just following up regarding your property requirement (${lead.interest || "property search"}). Are you still looking?`
    );
    window.open(`https://wa.me/${phone}?text=${message}`, "_blank");
  }

  if (authLoading && !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-white">
        <div className="flex items-center gap-3 rounded-3xl border border-white/10 bg-white/10 px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-300" />
          Loading BrokerPulse...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#134e4a,_#09090b_35%,_#020617_100%)] px-4 py-8 text-white">
        <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 lg:grid-cols-2">
          <section>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-sm font-medium text-emerald-200">
              <Sparkles className="h-4 w-4" />
              BrokerPulse early access
            </div>
            <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">Never lose a property lead again.</h1>
            <p className="mt-5 max-w-xl text-lg text-zinc-300">
              Save leads, set follow-up dates, and open WhatsApp in one click. Built for UAE real estate agents managing enquiries from Bayut, Property Finder, Instagram, and WhatsApp.
            </p>
            <div className="mt-6 grid max-w-xl gap-3 sm:grid-cols-3">
              <MiniFeature title="Follow-ups" text="Know who to message today." />
              <MiniFeature title="WhatsApp" text="Open follow-ups instantly." />
              <MiniFeature title="CRM-lite" text="Simple, fast, focused." />
            </div>
          </section>

          <Card className="rounded-3xl border-white/10 bg-white/10 text-white shadow-2xl backdrop-blur">
            <CardContent className="p-6">
              <h2 className="text-2xl font-bold">{authMode === "login" ? "Login" : "Create account"}</h2>
              <p className="mt-1 text-sm text-zinc-400">
                {authMode === "login" ? "Access your lead dashboard." : "Create your BrokerPulse test account."}
              </p>

              <form onSubmit={handleAuth} className="mt-6 space-y-4">
                <label className="block space-y-1">
                  <span className="text-sm text-zinc-300">Email</span>
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(event) => setAuthEmail(event.target.value)}
                    placeholder="agent@example.com"
                    className="w-full rounded-2xl border border-white/10 bg-zinc-950/70 px-4 py-3 outline-none ring-emerald-400/30 transition placeholder:text-zinc-600 focus:ring-4"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-sm text-zinc-300">Password</span>
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(event) => setAuthPassword(event.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-2xl border border-white/10 bg-zinc-950/70 px-4 py-3 outline-none ring-emerald-400/30 transition placeholder:text-zinc-600 focus:ring-4"
                  />
                </label>

                {authError ? <p className="rounded-2xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{authError}</p> : null}
                {authMessage ? <p className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">{authMessage}</p> : null}

                <Button disabled={authLoading} className="w-full rounded-2xl bg-emerald-400 py-6 text-base font-bold text-zinc-950 hover:bg-emerald-300">
                  {authLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {authMode === "login" ? "Login" : "Create account"}
                </Button>
              </form>

              <button
                onClick={() => {
                  setAuthMode(authMode === "login" ? "signup" : "login");
                  setAuthError("");
                  setAuthMessage("");
                }}
                className="mt-4 text-sm text-emerald-200 hover:text-emerald-100"
              >
                {authMode === "login" ? "Need an account? Sign up" : "Already have an account? Login"}
              </button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#134e4a,_#09090b_35%,_#020617_100%)] text-white">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-sm font-medium text-emerald-200">
              <Sparkles className="h-4 w-4" />
              Connected to Supabase
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">BrokerPulse</h1>
            <p className="mt-2 max-w-2xl text-base text-zinc-300">
              Logged in as <span className="text-emerald-200">{session.user.email}</span>
            </p>
          </div>

          <Button onClick={signOut} variant="outline" className="rounded-2xl border-white/10 bg-white/5 text-white hover:bg-white/10">
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </header>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total leads" value={stats.total} icon={<UserRound className="h-5 w-5" />} />
          <StatCard title="Due today" value={stats.dueToday} icon={<Clock3 className="h-5 w-5" />} highlight />
          <StatCard title="Interested" value={stats.interested} icon={<Phone className="h-5 w-5" />} />
          <StatCard title="Closed" value={stats.closed} icon={<CheckCircle2 className="h-5 w-5" />} />
        </section>

        <main className="mt-6 grid gap-6 lg:grid-cols-[420px_1fr]">
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <Card className="rounded-3xl border-white/10 bg-white/10 text-white shadow-2xl backdrop-blur">
              <CardContent className="p-5">
                <div className="mb-5 flex items-center gap-3">
                  <div className="rounded-2xl bg-emerald-400/20 p-3 text-emerald-200">
                    <Plus className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold">Add new lead</h2>
                    <p className="text-sm text-zinc-400">Saved to Supabase under your account.</p>
                  </div>
                </div>

                <form onSubmit={addLead} className="space-y-3">
                  <Input label="Client name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} placeholder="e.g. Sarah Williams" />
                  <Input label="Phone" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} placeholder="e.g. +971501234567" />
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Budget" value={form.budget} onChange={(value) => setForm({ ...form, budget: value })} placeholder="AED 1.2M" />
                    <Input label="Source" value={form.source} onChange={(value) => setForm({ ...form, source: value })} placeholder="Bayut" />
                  </div>
                  <Input label="Property interest" value={form.interest} onChange={(value) => setForm({ ...form, interest: value })} placeholder="2BR Downtown" />

                  <div className="grid grid-cols-2 gap-3">
                    <DatePickerInput label="Follow-up date" value={form.followUpDate} onChange={(value) => setForm({ ...form, followUpDate: value })} />
                    <label className="space-y-1">
                      <span className="text-sm text-zinc-300">Status</span>
                      <select
                        value={form.status}
                        onChange={(event) => setForm({ ...form, status: event.target.value })}
                        className="w-full rounded-2xl border border-white/10 bg-zinc-950/70 px-3 py-3 text-sm outline-none ring-emerald-400/30 transition focus:ring-4"
                      >
                        {statusOptions.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-sm text-zinc-300">Notes</span>
                    <textarea
                      value={form.notes}
                      onChange={(event) => setForm({ ...form, notes: event.target.value })}
                      placeholder="What did they ask for? When should you call?"
                      rows={4}
                      className="w-full resize-none rounded-2xl border border-white/10 bg-zinc-950/70 px-3 py-3 text-sm outline-none ring-emerald-400/30 transition placeholder:text-zinc-600 focus:ring-4"
                    />
                  </label>

                  <Button disabled={saving} className="w-full rounded-2xl bg-emerald-400 py-6 text-base font-bold text-zinc-950 hover:bg-emerald-300">
                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {saving ? "Saving..." : "Add Lead"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.section>

          <section>
            <Card className="rounded-3xl border-white/10 bg-white/10 text-white shadow-2xl backdrop-blur">
              <CardContent className="p-5">
                <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">Lead command center</h2>
                    <p className="text-sm text-zinc-400">{leadsLoading ? "Loading leads..." : "Work today’s follow-ups first."}</p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="relative sm:col-span-2 xl:col-span-1">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search leads"
                        className="w-full rounded-2xl border border-white/10 bg-zinc-950/70 py-3 pl-9 pr-3 text-sm outline-none ring-emerald-400/30 transition placeholder:text-zinc-600 focus:ring-4"
                      />
                    </div>

                    <Select value={statusFilter} onChange={setStatusFilter} options={["All", ...statusOptions]} />
                    <Select value={sourceFilter} onChange={setSourceFilter} options={sources} />
                    <Select
                      value={sortMode}
                      onChange={setSortMode}
                      options={[
                        { label: "Follow-up ↑", value: "followUpAsc" },
                        { label: "Follow-up ↓", value: "followUpDesc" },
                        { label: "Newest", value: "newest" },
                      ]}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {leadsLoading ? (
                    <div className="flex items-center justify-center rounded-3xl border border-white/10 bg-zinc-950/40 p-8 text-zinc-300">
                      <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-300" />
                      Loading your leads...
                    </div>
                  ) : filteredLeads.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-white/10 bg-zinc-950/40 p-8 text-center">
                      <Home className="mx-auto mb-3 h-8 w-8 text-zinc-500" />
                      <p className="font-semibold">No leads found</p>
                      <p className="mt-1 text-sm text-zinc-400">Add a lead or clear your filters.</p>
                    </div>
                  ) : (
                    filteredLeads.map((lead, index) => (
                      <motion.div
                        key={lead.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.2) }}
                        className="rounded-3xl border border-white/10 bg-zinc-950/50 p-4"
                      >
                        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-bold">{lead.name}</h3>
                              <span className={classNames("rounded-full border px-2.5 py-1 text-xs font-medium", statusBadge(lead.status))}>{lead.status}</span>
                              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">{lead.source || "Manual"}</span>
                            </div>

                            <div className="mt-3 grid gap-2 text-sm text-zinc-300 md:grid-cols-2">
                              <Detail icon={<Phone className="h-4 w-4" />} text={lead.phone} />
                              <Detail icon={<CalendarDays className="h-4 w-4" />} text={`Follow up: ${formatDate(lead.followUpDate)}`} />
                              <Detail icon={<Home className="h-4 w-4" />} text={lead.interest || "No property interest"} />
                              <Detail icon={<Sparkles className="h-4 w-4" />} text={lead.budget || "No budget added"} />
                            </div>

                            {lead.notes ? <p className="mt-3 rounded-2xl bg-white/5 p-3 text-sm text-zinc-300">{lead.notes}</p> : null}
                          </div>

                          <div className="flex flex-wrap gap-2 xl:justify-end">
                            <Button onClick={() => openWhatsApp(lead)} className="rounded-2xl bg-emerald-400 text-zinc-950 hover:bg-emerald-300">
                              <MessageCircle className="mr-2 h-4 w-4" />
                              WhatsApp
                            </Button>
                            <select
                              value={lead.status}
                              onChange={(event) => updateLead(lead.id, { status: event.target.value })}
                              className="rounded-2xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm outline-none"
                            >
                              {statusOptions.map((status) => (
                                <option key={status}>{status}</option>
                              ))}
                            </select>
                            <DatePickerInput value={lead.followUpDate} onChange={(value) => updateLead(lead.id, { followUpDate: value })} compact />
                            <Button variant="outline" onClick={() => deleteLead(lead.id)} className="rounded-2xl border-red-400/20 bg-red-400/10 text-red-200 hover:bg-red-400/20">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </section>
        </main>
      </div>
    </div>
  );
}

function MiniFeature({ title, text }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <p className="font-semibold text-emerald-200">{title}</p>
      <p className="mt-1 text-sm text-zinc-400">{text}</p>
    </div>
  );
}

function StatCard({ title, value, icon, highlight }) {
  return (
    <Card className={classNames("rounded-3xl border-white/10 text-white shadow-2xl backdrop-blur", highlight ? "bg-emerald-400/15" : "bg-white/10")}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-zinc-300">{title}</p>
          <div className="rounded-2xl bg-white/10 p-2 text-emerald-200">{icon}</div>
        </div>
        <p className="mt-3 text-4xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

function Input({ label, value, onChange, placeholder }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-zinc-300">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-white/10 bg-zinc-950/70 px-3 py-3 text-sm outline-none ring-emerald-400/30 transition placeholder:text-zinc-600 focus:ring-4"
      />
    </label>
  );
}

function DatePickerInput({ label, value, onChange, compact }) {
  const inputRef = useRef(null);

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;

    if (typeof input.showPicker === "function") {
      input.showPicker();
    } else {
      input.focus();
      input.click();
    }
  }

  const input = (
    <div className={classNames("flex items-center gap-2 rounded-2xl border border-white/10 bg-zinc-950/70 px-3", compact ? "py-1.5" : "py-2.5")}>
      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none [color-scheme:dark]"
      />
      <button
        type="button"
        onClick={openPicker}
        className="rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-300"
      >
        Pick
      </button>
    </div>
  );

  if (compact) return input;

  return (
    <label className="space-y-1">
      <span className="text-sm text-zinc-300">{label}</span>
      {input}
    </label>
  );
}

function Select({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-2xl border border-white/10 bg-zinc-950/70 px-3 py-3 text-sm outline-none ring-emerald-400/30 transition focus:ring-4"
    >
      {options.map((option) => {
        const label = typeof option === "string" ? option : option.label;
        const optionValue = typeof option === "string" ? option : option.value;
        return (
          <option key={optionValue} value={optionValue}>
            {label}
          </option>
        );
      })}
    </select>
  );
}

function Detail({ icon, text }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-white/5 px-3 py-2">
      <span className="shrink-0 text-emerald-200">{icon}</span>
      <span className="truncate">{text}</span>
    </div>
  );
}

"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { ClientNote, getDefaultState, ModelProfile, normalizeTheme, Shift, Site, TextSnippet, TrackerState } from "@/lib/state";

type View = "dashboard" | "shift" | "history" | "sites" | "clients" | "models" | "snippets";
type Period = "today" | "week" | "month" | "year" | "all";
type DraftShift = { date: string; timeFrom: string; timeTo: string; hours: string; modelId: string; entries: Record<string, string> };

type Rates = Record<string, number>;
const fallbackRates: Rates = { "zł": 1, "$": 3.55, "€": 4.15, "£": 4.7 };
const currencyCodes: Record<string, string> = { "zł": "PLN", "$": "USD", "€": "EUR", "£": "GBP" };
const navigation: { id: View; label: string; icon: string }[] = [
  { id: "dashboard", label: "Pulpit", icon: "◫" },
  { id: "shift", label: "Dodaj zmianę", icon: "+" },
  { id: "history", label: "Historia pracy", icon: "▤" },
  { id: "sites", label: "Platformy", icon: "◉" },
  { id: "clients", label: "Baza klientów", icon: "♧" },
  { id: "models", label: "Modelki", icon: "♙" },
  { id: "snippets", label: "Wklejki", icon: "▧" },
];

function dateKey(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function periodStart(period: Period) {
  const now = new Date();
  if (period === "all") return "0000-00-00";
  if (period === "today") return dateKey(now);
  if (period === "year") return dateKey(new Date(now.getFullYear(), 0, 1));
  if (period === "week") {
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return dateKey(monday);
  }
  return dateKey(new Date(now.getFullYear(), now.getMonth(), 1));
}

function formatMoney(pln: number, currency: TrackerState["currency"], rates: Rates) {
  const value = pln / (rates[currency] || 1);
  return new Intl.NumberFormat("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value) + (currency === "zł" ? " zł" : ` ${currency}`);
}

function formatHours(hours: number) {
  const total = Math.round(hours * 60);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, "0")}m`;
}

function shiftCountLabel(count: number, period: Period) {
  const lastTwo = count % 100;
  const lastOne = count % 10;
  const noun = count === 1 ? "zmiana" : lastOne >= 2 && lastOne <= 4 && (lastTwo < 12 || lastTwo > 14) ? "zmiany" : "zmian";
  const periodLabel: Record<Period, string> = {
    today: "dzisiaj",
    week: "w tym tygodniu",
    month: "w tym miesiącu",
    year: "w tym roku",
    all: "łącznie",
  };
  return `${count} ${noun} ${periodLabel[period]}`;
}

function shiftEarningsPLN(shift: Shift, sites: Site[], rates: Rates) {
  return Object.entries(shift.entries || {}).reduce((sum, [siteId, entry]) => {
    const site = sites.find((item) => item.id === siteId);
    if (!site) return sum;
    const earnings = Number(entry?.earnings) || 0;
    const value = site.currency === "tokens" ? earnings * 0.05 * rates["$"] : earnings * (rates[site.currency] || 1);
    return sum + value;
  }, 0);
}

function emptyDraft(sites: Site[], modelId = ""): DraftShift {
  return {
    date: dateKey(), timeFrom: "", timeTo: "", hours: "", modelId,
    entries: Object.fromEntries(sites.map((site) => [site.id, ""])),
  };
}

export default function Tracker() {
  const [rates, setRates] = useState<Rates>(fallbackRates);
  const [rateStatus, setRateStatus] = useState("Pobieranie kursów NBP…");
  const [state, setState] = useState<TrackerState>(getDefaultState);
  const [view, setView] = useState<View>("dashboard");
  const [period, setPeriod] = useState<Period>("month");
  const [loaded, setLoaded] = useState(false);
  const [canSave, setCanSave] = useState(false);
  const [sync, setSync] = useState("Łączenie z bazą…");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [draft, setDraft] = useState<DraftShift>(() => emptyDraft(getDefaultState().sites));
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteCurrency, setNewSiteCurrency] = useState<Site["currency"]>("$");
  const [newSiteColor, setNewSiteColor] = useState("#8b5cf6");
  const [modelName, setModelName] = useState("");
  const [modelNotes, setModelNotes] = useState("");
  const [snippetTitle, setSnippetTitle] = useState("");
  const [snippetGerman, setSnippetGerman] = useState("");
  const [snippetEnglish, setSnippetEnglish] = useState("");
  const [editingSnippetId, setEditingSnippetId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState("all");
  const [clientName, setClientName] = useState("");
  const [clientNotes, setClientNotes] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function refreshRates() {
      try {
        const response = await fetch("/api/rates", { cache: "no-store" });
        if (!response.ok) throw new Error("NBP unavailable");
        const data = await response.json() as { rates: Rates; date: string };
        if (!active) return;
        setRates(data.rates);
        setRateStatus(`Kursy NBP z ${data.date}`);
      } catch {
        if (active) setRateStatus("NBP niedostępny · użyto ostatnich dostępnych kursów lub kursów domyślnych");
      }
    }
    void refreshRates();
    const timer = window.setInterval(refreshRates, 60 * 60 * 1000);
    const onVisible = () => { if (document.visibilityState === "visible") void refreshRates(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/state", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { window.location.reload(); return null; }
        if (!response.ok) throw new Error((await response.json()).error || "Błąd połączenia.");
        return response.json() as Promise<TrackerState>;
      })
      .then((data) => {
        if (!active || !data) return;
        setState({ ...getDefaultState(), ...data, theme: normalizeTheme(data.theme) });
        setLoaded(true);
        setCanSave(true);
        setSync("Połączono z Neon");
      })
      .catch((error: unknown) => {
        if (active) { setSync(error instanceof Error ? error.message : "Brak połączenia z bazą"); setLoaded(true); }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!loaded || !canSave) return;
    const timer = window.setTimeout(async () => {
      setSync("Zapisywanie…");
      try {
        const response = await fetch("/api/state", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state),
        });
        if (!response.ok) throw new Error((await response.json()).error || "Nie udało się zapisać.");
        setSync("Zapisano w Neon");
      } catch (error) {
        setSync(error instanceof Error ? error.message : "Błąd zapisu");
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [state, loaded, canSave]);

  useEffect(() => {
    if (!timerRunning) return;
    const timer = window.setInterval(() => setTimerSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning]);

  const filteredShifts = useMemo(() => {
    const start = periodStart(period);
    return [...state.shifts].filter((shift) => shift.date >= start
      && (selectedModelId === "all" || shift.modelId === selectedModelId))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.shifts, period, selectedModelId]);

  const totals = useMemo(() => {
    const earnings = filteredShifts.reduce((sum, shift) => sum + shiftEarningsPLN(shift, state.sites, rates), 0);
    const hours = filteredShifts.reduce((sum, shift) => sum + (Number(shift.hours) || 0), 0);
    return { earnings, hours, count: filteredShifts.length, hourly: hours ? earnings / hours : 0 };
  }, [filteredShifts, state.sites, rates]);

  const siteTotals = useMemo(() => state.sites.map((site) => {
    const total = filteredShifts.reduce((sum, shift) => {
      const amount = Number(shift.entries?.[site.id]?.earnings) || 0;
      return sum + (site.currency === "tokens" ? amount * 0.05 * rates["$"] : amount * (rates[site.currency] || 1));
    }, 0);
    return { ...site, total };
  }).filter((site) => site.total > 0).sort((a, b) => b.total - a.total), [state.sites, filteredShifts, rates]);

  const title = navigation.find((item) => item.id === view)?.label || "Pulpit";
  const timerLabel = `${String(Math.floor(timerSeconds / 3600)).padStart(2, "0")}:${String(Math.floor((timerSeconds % 3600) / 60)).padStart(2, "0")}:${String(timerSeconds % 60).padStart(2, "0")}`;

  function updateState(updater: (previous: TrackerState) => TrackerState) {
    setState((previous) => updater(previous));
  }

  function startNewShift() {
    setEditingId(null);
    setDraft(emptyDraft(state.sites, state.models[0]?.id || ""));
    setView("shift");
  }

  function startEditShift(shift: Shift) {
    setEditingId(shift.id);
    setDraft({
      date: shift.date,
      timeFrom: shift.timeFrom || "",
      timeTo: shift.timeTo || "",
      hours: String(shift.hours || ""),
      modelId: shift.modelId || "",
      entries: Object.fromEntries(state.sites.map((site) => [site.id, String(shift.entries?.[site.id]?.earnings ?? "")])),
    });
    setView("shift");
  }

  function updateTime(which: "timeFrom" | "timeTo", value: string) {
    setDraft((current) => {
      const digits = value.replace(/\D/g, "").slice(0, 4);
      const formatted = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
      const next = { ...current, [which]: formatted };
      const validTime = (time: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
      if (validTime(next.timeFrom) && validTime(next.timeTo)) {
        const [fromH, fromM] = next.timeFrom.split(":").map(Number);
        const [toH, toM] = next.timeTo.split(":").map(Number);
        let minutes = toH * 60 + toM - fromH * 60 - fromM;
        if (minutes < 0) minutes += 24 * 60;
        next.hours = (minutes / 60).toFixed(2);
      } else {
        next.hours = "";
      }
      return next;
    });
  }

  function finishTime(which: "timeFrom" | "timeTo") {
    const value = draft[which];
    if (/^(?:[01]?\d|2[0-3])$/.test(value)) updateTime(which, `${value.padStart(2, "0")}00`);
  }

  function saveShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = Object.fromEntries(Object.entries(draft.entries)
      .filter(([, value]) => Number(value) > 0)
      .map(([siteId, value]) => [siteId, { earnings: Number(value) }]));
    const shift: Shift = {
      id: editingId || crypto.randomUUID(), date: draft.date, timeFrom: draft.timeFrom,
      timeTo: draft.timeTo, hours: Number(draft.hours) || 0, modelId: draft.modelId || undefined, entries,
    };
    updateState((previous) => ({
      ...previous,
      shifts: editingId ? previous.shifts.map((item) => item.id === editingId ? shift : item) : [shift, ...previous.shifts],
    }));
    setEditingId(null);
    setView("history");
    setNotice("Zmiana zapisana.");
    window.setTimeout(() => setNotice(""), 2500);
  }

  function deleteShift(id: string) {
    if (!window.confirm("Usunąć tę zmianę z historii?")) return;
    updateState((previous) => ({ ...previous, shifts: previous.shifts.filter((shift) => shift.id !== id) }));
  }

  function addSite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newSiteName.trim();
    if (!name) return;
    const site: Site = { id: crypto.randomUUID(), name, color: newSiteColor, enabled: true, currency: newSiteCurrency };
    updateState((previous) => ({ ...previous, sites: [...previous.sites, site] }));
    setNewSiteName("");
  }

  function addClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = clientName.trim();
    if (!name) return;
    const client: ClientNote = { id: crypto.randomUUID(), name, notes: clientNotes.trim(), addedAt: dateKey() };
    updateState((previous) => ({ ...previous, clients: [client, ...previous.clients] }));
    setClientName("");
    setClientNotes("");
  }

  function addModel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = modelName.trim();
    if (!name) return;
    const model: ModelProfile = { id: crypto.randomUUID(), name, notes: modelNotes.trim(), addedAt: dateKey() };
    updateState((previous) => ({ ...previous, models: [...previous.models, model] }));
    setModelName("");
    setModelNotes("");
  }

  function editModel(model: ModelProfile) {
    const name = window.prompt("Nazwa modelki", model.name);
    if (name === null || !name.trim()) return;
    const notes = window.prompt("Notatki (opcjonalnie)", model.notes);
    if (notes === null) return;
    updateState((previous) => ({ ...previous, models: previous.models.map((item) => item.id === model.id
      ? { ...item, name: name.trim(), notes: notes.trim() } : item) }));
  }

  function deleteModel(model: ModelProfile) {
    if (!window.confirm(`Usunąć modelkę ${model.name}? Jej zapisane zmiany pozostaną w historii.`)) return;
    updateState((previous) => ({ ...previous, models: previous.models.filter((item) => item.id !== model.id) }));
    if (selectedModelId === model.id) setSelectedModelId("all");
  }

  function resetSnippetForm() {
    setEditingSnippetId(null);
    setSnippetTitle("");
    setSnippetGerman("");
    setSnippetEnglish("");
  }

  function saveSnippet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = snippetTitle.trim();
    const german = snippetGerman.trim();
    const english = snippetEnglish.trim();
    if (!title || (!german && !english)) return;
    const snippet: TextSnippet = { id: editingSnippetId || crypto.randomUUID(), title, german, english };
    updateState((previous) => ({
      ...previous,
      snippets: editingSnippetId
        ? previous.snippets.map((item) => item.id === editingSnippetId ? snippet : item)
        : [...previous.snippets, snippet],
    }));
    resetSnippetForm();
  }

  function editSnippet(snippet: TextSnippet) {
    setEditingSnippetId(snippet.id);
    setSnippetTitle(snippet.title);
    setSnippetGerman(snippet.german);
    setSnippetEnglish(snippet.english);
    document.getElementById("snippet-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function deleteSnippet(snippet: TextSnippet) {
    if (!window.confirm(`Usunąć wklejkę ${snippet.title}?`)) return;
    updateState((previous) => ({ ...previous, snippets: previous.snippets.filter((item) => item.id !== snippet.id) }));
    if (editingSnippetId === snippet.id) resetSnippetForm();
  }

  async function copySnippet(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Skopiowano tekst.");
    } catch {
      setNotice("Nie udało się skopiować tekstu. Zaznacz go i skopiuj ręcznie.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.reload();
  }

  return (
    <div className={`app-shell ${state.theme}`}>
      <aside className="sidebar">
        <div className="brand"><span className="brand-dot" />Studio Tracker</div>
        <div className={`sync-pill ${sync.includes("Połączono") || sync.includes("Zapisano") ? "is-ok" : ""}`}>
          <span className="sync-dot" />{sync}
        </div>
        <nav className="main-nav" aria-label="Nawigacja">
          {navigation.map((item) => (
            <button key={item.id} className={`nav-item ${view === item.id ? "active" : ""}`} onClick={() => item.id === "shift" ? startNewShift() : setView(item.id)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <label className="select-setting"><span>Waluta</span>
            <select value={state.currency} onChange={(event) => updateState((old) => ({ ...old, currency: event.target.value as TrackerState["currency"] }))}>
              <option value="$">$ USD</option><option value="€">€ EUR</option><option value="zł">zł PLN</option><option value="£">£ GBP</option>
            </select>
          </label>
          <label className="select-setting"><span>Motyw</span>
            <select value={state.theme} onChange={(event) => updateState((old) => ({ ...old, theme: event.target.value as TrackerState["theme"] }))}>
              <option value="theme-neon">Neon cyber</option><option value="theme-dark">Miętowy ciemny</option><option value="theme-ocean">Ocean</option>
            </select>
          </label>
          <button className="logout-button" onClick={logout}>Wyloguj się <span>↗</span></button>
        </div>
      </aside>

      <main className="main-content">
        <header className="page-header">
          <div><p className="eyebrow">STUDIO TRACKER</p><h1>{title}</h1>
            <p className="muted">{view === "dashboard" ? "Podsumowanie zarobków i czasu pracy" : navigation.find((item) => item.id === view)?.label}</p>
          </div>
          {view === "dashboard" && <div className="header-filters">
            <select className="period-select" value={selectedModelId} onChange={(event) => setSelectedModelId(event.target.value)} aria-label="Filtruj modelkę">
              <option value="all">Wszystkie modelki</option>{state.models.map((model) => <option value={model.id} key={model.id}>{model.name}</option>)}
            </select>
            <select className="period-select" value={period} onChange={(event) => setPeriod(event.target.value as Period)} aria-label="Wybierz okres">
              <option value="month">Ten miesiąc</option><option value="year">Ten rok</option><option value="week">Ten tydzień</option><option value="today">Dzisiaj</option><option value="all">Cały okres</option>
            </select>
          </div>}
        </header>
        {notice && <div className="toast">{notice}</div>}
        {!loaded ? <div className="loading-card">Łączenie z bazą danych…</div> : null}
        {loaded && !sync.includes("Połączono") && !sync.includes("Zapisano") && <div className="connection-warning">{sync}. Zmiany mogą nie zapisać się, dopóki baza nie będzie skonfigurowana.</div>}

        {view === "dashboard" && loaded && <section className="view-stack">
          <div className="stats-grid">
            <article className="stat-card featured"><div className="stat-top"><span>ŁĄCZNE ZAROBKI</span><span className="stat-icon">↗</span></div><strong>{formatMoney(totals.earnings, state.currency, rates)}</strong><small>{shiftCountLabel(filteredShifts.length, period)}</small></article>
            <article className="stat-card"><div className="stat-top"><span>PRZEPRACOWANY CZAS</span><span className="stat-icon">◷</span></div><strong>{formatHours(totals.hours)}</strong><small>Łącznie w wybranym okresie</small></article>
            <article className="stat-card"><div className="stat-top"><span>PRZYCHÓD NA GODZINĘ</span><span className="stat-icon">⌁</span></div><strong>{formatMoney(totals.hourly, "zł", rates)} / h</strong><small>Przychód podzielony przez czas · {rateStatus}</small></article>
          </div>
          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-heading"><div><h2>Zarobki według platform</h2><p>Przeliczone według kursów NBP · {rateStatus}</p></div><span className="panel-mark">▥</span></div>
              {siteTotals.length === 0 ? <div className="empty-state">Brak zarobków w tym okresie. Dodaj swoją pierwszą zmianę.</div> : <div className="site-bars">{siteTotals.map((site) => <div className="site-bar-row" key={site.id}>
                <div className="site-bar-label"><span className="site-dot" style={{ background: site.color }} />{site.name}<strong>{formatMoney(site.total, state.currency, rates)}</strong></div>
                <div className="bar-track"><div className="bar-fill" style={{ background: site.color, width: `${Math.max(4, site.total / siteTotals[0].total * 100)}%` }} /></div>
              </div>)}</div>}
            </section>
            <section className="panel recent-panel">
              <div className="panel-heading"><div><h2>Ostatnie zmiany</h2><p>Ostatnio zapisane sesje</p></div><button className="text-button" onClick={() => setView("history")}>Zobacz wszystkie →</button></div>
              {filteredShifts.slice(0, 5).length === 0 ? <div className="empty-state">Nie ma jeszcze zapisanych zmian.</div> : <div className="recent-list">{filteredShifts.slice(0, 5).map((shift) => <div className="recent-row" key={shift.id}>
                <span className="recent-date"><b>{new Date(`${shift.date}T12:00:00`).toLocaleDateString("pl-PL", { day: "2-digit" })}</b><small>{new Date(`${shift.date}T12:00:00`).toLocaleDateString("pl-PL", { month: "short" })}</small></span>
                <span className="recent-info"><b>{shift.timeFrom && shift.timeTo ? `${shift.timeFrom} – ${shift.timeTo}` : "Zmiana"}</b><small>{formatHours(shift.hours)}</small></span>
                <strong>{formatMoney(shiftEarningsPLN(shift, state.sites, rates), state.currency, rates)}</strong>
              </div>)}</div>}
              <button className="button primary wide-button" onClick={startNewShift}>+ Zarejestruj zmianę</button>
            </section>
          </div>
        </section>}

        {view === "shift" && loaded && <section className="panel shift-panel">
          <div className="panel-heading"><div><h2>{editingId ? "Edytuj zmianę" : "Zarejestruj zmianę"}</h2><p>Wpisz czas pracy i zarobki z poszczególnych platform</p></div></div>
          <div className="timer-box"><div><span>STOPER ZMIANY</span><strong>{timerLabel}</strong></div><div className="button-row"><button className="button secondary" type="button" onClick={() => setTimerRunning((running) => !running)}>{timerRunning ? "Pauza" : "Start"}</button><button className="button secondary" type="button" onClick={() => { setTimerRunning(false); setTimerSeconds(0); }}>Reset</button><button className="button secondary" type="button" onClick={() => { setDraft((old) => ({ ...old, hours: (timerSeconds / 3600).toFixed(2) })); setTimerRunning(false); }}>Użyj czasu</button></div></div>
          <form onSubmit={saveShift}>
            <div className="shift-meta-grid">
              <label className="field-label">Data<input type="date" value={draft.date} onChange={(event) => setDraft((old) => ({ ...old, date: event.target.value }))} required /></label>
              <label className="field-label">Modelka<select value={draft.modelId} onChange={(event) => setDraft((old) => ({ ...old, modelId: event.target.value }))} required={state.models.length > 0}><option value="">Bez przypisania</option>{state.models.map((model) => <option value={model.id} key={model.id}>{model.name}</option>)}</select></label>
              <label className="field-label">Od<input type="text" inputMode="numeric" placeholder="HH:MM" maxLength={5} pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" title="Wpisz godzinę, np. 20 lub 20:30" value={draft.timeFrom} onChange={(event) => updateTime("timeFrom", event.target.value)} onBlur={() => finishTime("timeFrom")} /></label>
              <label className="field-label">Do<input type="text" inputMode="numeric" placeholder="HH:MM" maxLength={5} pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" title="Wpisz godzinę, np. 22 lub 22:30" value={draft.timeTo} onChange={(event) => updateTime("timeTo", event.target.value)} onBlur={() => finishTime("timeTo")} /></label>
              <label className="field-label">Godziny pracy<input type="number" min="0" step="0.01" value={draft.hours} readOnly placeholder="Uzupełnij Od i Do" title="Czas pracy wylicza się automatycznie z godzin Od i Do" /></label>
            </div>
            <div className="earnings-heading"><h3>Zarobki według platform</h3><span>Kwotę wpisz w walucie danej platformy</span></div>
            {state.sites.filter((site) => site.enabled).length === 0 ? <div className="empty-state">Włącz platformy, aby dodać przychody.</div> : <div className="earnings-grid">{state.sites.filter((site) => site.enabled).map((site) => <label className="earning-field" key={site.id}>
              <span><i className="site-dot" style={{ background: site.color }} />{site.name}</span>
              <div><input type="number" min="0" step="0.01" value={draft.entries[site.id] ?? ""} onChange={(event) => setDraft((old) => ({ ...old, entries: { ...old.entries, [site.id]: event.target.value } }))} placeholder="0.00" /><small>{site.currency === "tokens" ? "tokeny" : site.currency}</small></div>
            </label>)}</div>}
            <div className="shift-form-footer"><div><span>Szacowana suma</span><b>{formatMoney(Object.entries(draft.entries).reduce((sum, [id, value]) => { const site = state.sites.find((item) => item.id === id); if (!site) return sum; const n = Number(value) || 0; return sum + (site.currency === "tokens" ? n * 0.05 * rates["$"] : n * (rates[site.currency] || 1)); }, 0), state.currency, rates)}</b></div><div className="button-row"><button className="button secondary" type="button" onClick={() => { setEditingId(null); setView("history"); }}>Anuluj</button><button className="button primary" type="submit">{editingId ? "Zapisz zmiany" : "Zapisz zmianę"}</button></div></div>
          </form>
        </section>}

        {view === "history" && loaded && <section className="panel">
          <div className="panel-heading"><div><h2>Historia zmian</h2><p>Wszystkie zapisane sesje pracy i zarobki</p></div><button className="button primary" onClick={startNewShift}>+ Dodaj zmianę</button></div>
          {state.shifts.length === 0 ? <div className="empty-state">Historia jest pusta. Zapisz pierwszą zmianę, aby zobaczyć podsumowanie.</div> : <div className="table-wrap"><table><thead><tr><th>DATA</th><th>MODELKA</th><th>GODZINY</th><th>PLATFORMY</th><th>ZAROBEK</th><th>AKCJE</th></tr></thead><tbody>
            {[...state.shifts].sort((a, b) => b.date.localeCompare(a.date)).map((shift) => <tr key={shift.id}><td><b>{new Date(`${shift.date}T12:00:00`).toLocaleDateString("pl-PL")}</b></td><td>{state.models.find((model) => model.id === shift.modelId)?.name || (shift.modelId ? "Usunięta modelka" : "—")}</td><td>{shift.timeFrom && shift.timeTo ? `${shift.timeFrom} – ${shift.timeTo}` : formatHours(shift.hours)}<small className="table-sub">{formatHours(shift.hours)}</small></td><td><div className="chip-list">{Object.entries(shift.entries || {}).map(([siteId, entry]) => { const site = state.sites.find((item) => item.id === siteId); return site ? <span className="earning-chip" key={siteId}><i className="site-dot" style={{ background: site.color }} />{site.name}: {entry.earnings} {site.currency}</span> : null; })}</div></td><td><b className="income-text">{formatMoney(shiftEarningsPLN(shift, state.sites, rates), state.currency, rates)}</b></td><td><div className="button-row compact"><button className="button secondary small" onClick={() => startEditShift(shift)}>Edytuj</button><button className="button danger small" onClick={() => deleteShift(shift.id)}>Usuń</button></div></td></tr>)}
          </tbody></table></div>}
        </section>}

        {view === "sites" && loaded && <section className="view-stack">
          <section className="panel"><div className="panel-heading"><div><h2>Dodaj platformę</h2><p>Dodaj własną pozycję do listy platform</p></div></div>
            <form className="add-site-form" onSubmit={addSite}><label className="field-label grow">Nazwa platformy<input value={newSiteName} onChange={(event) => setNewSiteName(event.target.value)} placeholder="np. Nowa platforma" required /></label><label className="field-label">Waluta<select value={newSiteCurrency} onChange={(event) => setNewSiteCurrency(event.target.value as Site["currency"])}><option value="$">USD ($)</option><option value="€">EUR (€)</option><option value="tokens">Tokeny</option><option value="zł">PLN (zł)</option><option value="£">GBP (£)</option></select></label><label className="field-label color-label">Kolor<input type="color" value={newSiteColor} onChange={(event) => setNewSiteColor(event.target.value)} /></label><button className="button primary" type="submit">Dodaj platformę</button></form>
          </section>
          <section className="panel"><div className="panel-heading"><div><h2>Twoje platformy</h2><p>Włącz lub wyłącz platformę w formularzu zmiany</p></div><span className="count-badge">{state.sites.length}</span></div>
            <div className="platform-grid">{state.sites.map((site) => <article className={`platform-card ${site.enabled ? "" : "disabled"}`} key={site.id}><div className="platform-card-top"><span className="platform-name"><i className="site-dot" style={{ background: site.color }} />{site.name}</span><label className="toggle"><input type="checkbox" checked={site.enabled} onChange={(event) => updateState((old) => ({ ...old, sites: old.sites.map((item) => item.id === site.id ? { ...item, enabled: event.target.checked } : item) }))} /><span /></label></div><div className="platform-card-bottom"><span>Waluta <b>{site.currency === "tokens" ? "Tokeny" : site.currency}</b></span><button className="icon-button" title={`Usuń ${site.name}`} onClick={() => { if (window.confirm(`Usunąć platformę ${site.name}?`)) updateState((old) => ({ ...old, sites: old.sites.filter((item) => item.id !== site.id) })); }}>×</button></div></article>)}</div>
          </section>
        </section>}

        {view === "clients" && loaded && <section className="clients-layout">
          <section className="panel client-form-panel"><div className="panel-heading"><div><h2>Dodaj notatkę</h2><p>Zapisz nick, imię i informacje, które chcesz pamiętać</p></div></div>
            <form onSubmit={addClient}><label className="field-label">Nick / imię<input value={clientName} onChange={(event) => setClientName(event.target.value)} placeholder="np. VIP_John99" required /></label><label className="field-label">Notatki<textarea rows={5} value={clientNotes} onChange={(event) => setClientNotes(event.target.value)} placeholder="Preferencje, ważne informacje…" /></label><button className="button primary" type="submit">Zapisz notatkę</button></form>
          </section>
          <section className="client-list">{state.clients.length === 0 ? <div className="panel empty-state">Nie masz jeszcze zapisanych notatek.</div> : state.clients.map((client) => <article className="panel client-card" key={client.id}><div className="client-card-top"><div><h3>{client.name}</h3><small>Dodano {new Date(`${client.addedAt}T12:00:00`).toLocaleDateString("pl-PL")}</small></div><button className="icon-button" title="Usuń notatkę" onClick={() => { if (window.confirm(`Usunąć notatkę ${client.name}?`)) updateState((old) => ({ ...old, clients: old.clients.filter((item) => item.id !== client.id) })); }}>×</button></div><p className="client-notes">{client.notes || "Brak dodatkowych notatek."}</p><button className="text-button" onClick={() => { const notes = window.prompt(`Edytuj notatkę: ${client.name}`, client.notes); if (notes !== null) updateState((old) => ({ ...old, clients: old.clients.map((item) => item.id === client.id ? { ...item, notes } : item) })); }}>Edytuj notatki</button></article>)}</section>
        </section>}

        {view === "models" && loaded && <section className="clients-layout">
          <section className="panel client-form-panel"><div className="panel-heading"><div><h2>Dodaj modelkę</h2><p>Nowa modelka pojawi się na liście przy rejestrowaniu zmian</p></div></div>
            <form onSubmit={addModel}><label className="field-label">Imię / nazwa<input value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder="np. Alex" required /></label><label className="field-label">Notatki<textarea rows={5} value={modelNotes} onChange={(event) => setModelNotes(event.target.value)} placeholder="Informacje pomocne przy organizacji pracy…" /></label><button className="button primary" type="submit">Dodaj modelkę</button></form>
          </section>
          <section className="client-list">{state.models.length === 0 ? <div className="panel empty-state">Nie dodano jeszcze modelki. Utwórz profil po lewej.</div> : state.models.map((model) => <article className="panel client-card" key={model.id}><div className="client-card-top"><div><h3>{model.name}</h3><small>Dodano {new Date(`${model.addedAt}T12:00:00`).toLocaleDateString("pl-PL")}</small></div></div><p className="client-notes">{model.notes || "Brak notatek."}</p><div className="button-row"><button className="button secondary small" onClick={() => editModel(model)}>Edytuj</button><button className="button danger small" onClick={() => deleteModel(model)}>Usuń</button></div></article>)}</section>
        </section>}
        {view === "snippets" && loaded && <section className="clients-layout">
          <section className="panel client-form-panel" id="snippet-form">
            <div className="panel-heading"><div><h2>{editingSnippetId ? "Edytuj wklejkę" : "Dodaj wklejkę"}</h2><p>Zapisz zdanie w jednym lub obu językach.</p></div></div>
            <form onSubmit={saveSnippet}>
              <label className="field-label">Nazwa<input value={snippetTitle} onChange={(event) => setSnippetTitle(event.target.value)} placeholder="np. Powitanie" required /></label>
              <label className="field-label">Niemiecki<textarea rows={4} value={snippetGerman} onChange={(event) => setSnippetGerman(event.target.value)} placeholder="Zdanie po niemiecku" required={!snippetEnglish.trim()} /></label>
              <label className="field-label">Angielski<textarea rows={4} value={snippetEnglish} onChange={(event) => setSnippetEnglish(event.target.value)} placeholder="Zdanie po angielsku" required={!snippetGerman.trim()} /></label>
              <div className="button-row"><button className="button primary" type="submit">{editingSnippetId ? "Zapisz zmiany" : "Dodaj wklejkę"}</button>{editingSnippetId && <button className="button secondary" type="button" onClick={resetSnippetForm}>Anuluj</button>}</div>
            </form>
          </section>
          <section className="snippet-lists" aria-label="Listy wklejek według języka">
            {([['Angielski', 'english'], ['Niemiecki', 'german']] as const).map(([language, key]) => {
              const items = state.snippets.filter((snippet) => snippet[key].trim());
              return <details className="panel snippet-list" key={key}>
                <summary><span>{language}</span><span className="snippet-list-count">{items.length} <span className="snippet-chevron">⌄</span></span></summary>
                {items.length === 0 ? <p className="empty-state">Brak wklejek w tym języku.</p> : <div className="snippet-list-items">
                  {items.map((snippet) => <article className="snippet-item" key={snippet.id}>
                    <h3>{snippet.title}</h3>
                    <p className="client-notes">{snippet[key]}</p>
                    <div className="button-row"><button className="text-button" type="button" onClick={() => copySnippet(snippet[key])}>Kopiuj</button><button className="button secondary small" type="button" onClick={() => editSnippet(snippet)}>Edytuj</button><button className="button danger small" type="button" onClick={() => deleteSnippet(snippet)}>Usuń</button></div>
                  </article>)}
                </div>}
              </details>;
            })}
          </section>
        </section>}
        <footer className="page-footer"><span>Studio Tracker</span><span>Przechowywanie w Neon PostgreSQL</span></footer>
      </main>
    </div>
  );
}

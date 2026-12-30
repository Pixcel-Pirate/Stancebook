import { useEffect, useMemo, useState } from "react";
import { Bookmark, BookOpen, Shield, Feather, FileText, Hammer, Keyboard, Network, ScrollText, Search, Sparkles, Users, X } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { MacroDetail } from "@/components/macro-detail";
import { ForeverView, HowItWorks, PatchNotesView } from "@/components/guide-view";
import { Logo } from "@/components/logo";
import { AbilitiesView } from "@/components/abilities-view";
import { TALENT_HASH, TalentsView } from "@/components/talents-view";
import { RacesView } from "@/components/races-view";
import { ArmoryView } from "@/components/armory-view";
import { KeybindsView } from "@/components/keybinds-view";
import { ProfessionsView } from "@/components/professions-view";
import { UpdateButton } from "@/components/update-button";
import { MoreList, PhoneTabBar, PhoneTopBar, Sheet, usePhone, type MoreItem, type PhoneTab } from "@/components/phone-nav";
import { ActionBar, dragMacro } from "@/components/action-bar";
import { AbilityTip, CLASS_ICON, ClassIcon, IconArt, primaryAbility, SpellIcon } from "@/components/spell-icon";
import { PROFESSIONS, type ProfessionId } from "@/lib/professions";
import { useFavorites } from "@/lib/favorites";
import { ICON_CDN } from "@/lib/abilities";
import { guideFor } from "@/lib/guide";
import { PATCHES, PATCH_NOTES } from "@/lib/patch-notes";
import {
  CATEGORIES,
  categoryLabel,
  CLASS_META,
  classMeta,
  findMacro,
  isClassId,
  MACROS,
  type Category,
  type ClassId,
  type Macro,
  macroText,
  type Spec,
} from "@/lib/macros";
import { cn, useStored } from "@/lib/utils";

export type Tab = "macros" | "abilities" | "talents" | "keybinds" | "races" | "armory" | "guide" | "forever" | "patches";

type State = {
  tab: Tab;
  c: ClassId;
  spec: Spec | "all";
  cat: Category | "all";
  q: string;
  m?: string;
  /** Professions is picked in the class rail like a class; its tabs are the guides. */
  profs: boolean;
  prof: ProfessionId;
};

const PREFS_KEY = "stancebook-prefs";

/** A shared talent link (#talents=<class>:<code>) opens straight on that class's talents. */
function sharedBuild(): Partial<State> {
  const m = TALENT_HASH.exec(location.hash);
  return m && isClassId(m[1]) ? { tab: "talents", c: m[1] } : {};
}

function loadPrefs(): Pick<State, "c" | "prof"> {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<State>;
    return { c: isClassId(raw.c) ? raw.c : "warrior", prof: isProfId(raw.prof) ? raw.prof : PROFESSIONS[0].id };
  } catch {
    return { c: "warrior", prof: PROFESSIONS[0].id };
  }
}

const SEARCH_HINT: Record<ClassId, string> = {
  warrior: "Search Charge, Taunt, mouseover…",
  paladin: "Search Holy Strike, Cleanse, Judgement…",
  hunter: "Search Auto Shot, pet, Feign…",
  rogue: "Search Stealth, Kick, Sap…",
  priest: "Search Shield, Flash Heal, Fade…",
  shaman: "Search Earth Shock, totem, Riptide…",
  mage: "Search Counterspell, Blink, sheep…",
  warlock: "Search Shadow Bolt, Fear, pet…",
  druid: "Search Rejuvenation, Growl, Prowl…",
};

const EMPTY_HINT: Record<ClassId, string> = {
  warrior: "Nothing matches. Clear a filter or try “pummel”, “mouseover”, or “forever”.",
  paladin: "Nothing matches. Clear a filter or try “judgement”, “cleanse”, or “seal”.",
  hunter: "Nothing matches. Clear a filter or try “pet”, “sting”, or “feign”.",
  rogue: "Nothing matches. Clear a filter or try “stealth”, “kick”, or “sap”.",
  priest: "Nothing matches. Clear a filter or try “shield”, “fade”, or “shadow”.",
  shaman: "Nothing matches. Clear a filter or try “shock”, “totem”, or “heal”.",
  mage: "Nothing matches. Clear a filter or try “counterspell”, “blink”, or “frost”.",
  warlock: "Nothing matches. Clear a filter or try “pet”, “fear”, or “bane”.",
  druid: "Nothing matches. Clear a filter or try “rejuv”, “bear”, or “prowl”.",
};

// Hex values for --cls (a registered <color>, so it must be a literal, not var()).
const CLASS_COLOR: Record<ClassId, string> = {
  warrior: "#c69b6d",
  paladin: "#f48cba",
  hunter: "#aad372",
  rogue: "#fff468",
  priest: "#f0ebe0",
  shaman: "#2a8cff",
  mage: "#3fc7eb",
  warlock: "#8788ee",
  druid: "#ff7c0a",
};

const PROF_COLOR = "#e8b64c";
const PROF_ICON = "trade_blacksmithing";
const isProfId = (v: unknown): v is ProfessionId => PROFESSIONS.some((p) => p.id === v);

function matchesQuery(m: Macro, q: string): boolean {
  if (!q) return true;
  const hay = [
    m.name,
    m.summary,
    m.how,
    m.when,
    m.category,
    ...m.specs,
    ...m.lines.map((l) => l.code),
    m.forever ? "forever" : "",
    m.talent ? "talent" : "",
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

function ClassCrest({ id, size = 40, on }: { id: ClassId; size?: number; on?: boolean }) {
  const Icon = CLASS_ICON[id];
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-[30%] transition-[filter,box-shadow] duration-300 ease-out"
      style={{
        width: size,
        height: size,
        color: CLASS_COLOR[id],
        background: "radial-gradient(circle at 35% 30%, #20253a, #07080d)",
        boxShadow: on
          ? `0 0 0 1px #000, 0 0 0 2px ${CLASS_COLOR[id]}, 0 0 22px -2px ${CLASS_COLOR[id]}`
          : "0 0 0 1px #000, 0 0 0 2px rgba(190,210,255,.12)",
        filter: on ? undefined : "saturate(.55) brightness(.8)",
      }}
      aria-hidden
    >
      <ClassIcon id={id} size={size} fallback={<Icon size={Math.round(size * 0.5)} strokeWidth={1.75} />} />
    </span>
  );
}

function ProfCrest({ size = 40, on }: { size?: number; on?: boolean }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-[30%] transition-[filter,box-shadow] duration-300 ease-out"
      style={{
        width: size,
        height: size,
        color: PROF_COLOR,
        background: "radial-gradient(circle at 35% 30%, #20253a, #07080d)",
        boxShadow: on
          ? `0 0 0 1px #000, 0 0 0 2px ${PROF_COLOR}, 0 0 22px -2px ${PROF_COLOR}`
          : "0 0 0 1px #000, 0 0 0 2px rgba(190,210,255,.12)",
        filter: on ? undefined : "saturate(.55) brightness(.8)",
      }}
      aria-hidden
    >
      <IconArt icon={PROF_ICON} size={size} fallback={<Hammer size={Math.round(size * 0.5)} strokeWidth={1.75} />} />
    </span>
  );
}

/** One line at the top: the newest patch's name, and a button to this class's notes. */
/** How many changes a class got in the newest patch. */
function latestCount(id: ClassId): number {
  return PATCH_NOTES[id][PATCHES[0].id]?.length ?? 0;
}

/** Which patch id each class's changes were last viewed for, like read/unread. */
type Seen = Partial<Record<ClassId, string>>;
const isSeen = (v: unknown): v is Seen => typeof v === "object" && v !== null && !Array.isArray(v);

/** Small "unread" count bubble on a class icon until you view that class after the newest patch. */
function ChangeBadge({ id, seen }: { id: ClassId; seen: Seen }) {
  const n = latestCount(id);
  if (!n || seen[id] === PATCHES[0].id) return null;
  return (
    <span className="pointer-events-none absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-cls px-1 text-[11px] font-bold text-[#0b0d18] tabular-nums shadow-[0_0_8px_var(--cls)]">
      {n}
    </span>
  );
}

function changesText(n: number): string {
  return n ? `${n} ${n === 1 ? "change" : "changes"}` : "no changes";
}

function PatchStrip({ classId, onOpenNotes }: { classId: ClassId; onOpenNotes: () => void }) {
  const latest = PATCHES[0];
  const label = classMeta(classId).label;
  const count = latestCount(classId);
  return (
    <section
      aria-label={`${latest.label} for ${label}`}
      className="patch-strip shrink-0 px-3 max-sm:hidden pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-5"
    >
      <div className="flex items-center gap-2.5">
        <ScrollText className="size-4 shrink-0 text-cls" />
        <p className="min-w-0 truncate text-sm font-semibold text-fg">
          <span className="font-normal text-fg-soft">Latest update: </span>
          <span className="font-display text-glow-hi">{latest.label}</span>
          <span className="text-fg-faint"> · </span>
          <span className={count ? "text-cls" : "font-normal text-fg-faint"}>
            {label}: {changesText(count)}
          </span>
        </p>
        <button type="button" onClick={onOpenNotes} className="ml-auto shrink-0 text-sm font-semibold text-cls hover:text-fg">
          See notes →
        </button>
      </div>
    </section>
  );
}

const TABS = [
  ["macros", "Spellbook", BookOpen],
  ["abilities", "Abilities", Sparkles],
  ["talents", "Talents", Network],
  ["keybinds", "Keybinds", Keyboard],
  ["races", "Races", Users],
  ["armory", "Armory", Shield],
  ["guide", "How they work", Feather],
  ["forever", "Forever notes", ScrollText],
  ["patches", "Patch notes", FileText],
] as const;

export function AppShell() {
  const [state, setState] = useState<State>(() => ({
    tab: "macros",
    spec: "all",
    cat: "all",
    q: "",
    profs: false,
    ...loadPrefs(),
    ...sharedBuild(),
  }));
  const { has, toggle } = useFavorites();
  const [savedOnly, setSavedOnly] = useState(false);
  const [seen, setSeen] = useStored<Seen>("stancebook-patch-seen", () => ({}), isSeen);
  const phone = usePhone();
  const [classSheet, setClassSheet] = useState(false);
  const [moreSheet, setMoreSheet] = useState(false);

  /** Clicking a class (or opening its patch notes) marks the newest patch as read for it. */
  function markSeen(id: ClassId) {
    if (seen[id] !== PATCHES[0].id) setSeen({ ...seen, [id]: PATCHES[0].id });
  }

  const { tab, c: classId, profs, prof } = state;
  const profGuide = PROFESSIONS.find((p) => p.id === prof) ?? PROFESSIONS[0];
  const meta = classMeta(classId);
  const spec = state.spec;
  const cat = state.cat;
  const q = state.q.trim().toLowerCase();
  const requested = findMacro(state.m);
  const selected = requested && requested.classId === classId ? requested : undefined;
  const catOptions = CATEGORIES.filter((c) => meta.categories.includes(c.id));
  const guide = guideFor(classId);

  // Dye the whole book in the class color; html transitions --cls so the change fades in.
  useEffect(() => {
    document.documentElement.style.setProperty("--cls", profs ? PROF_COLOR : CLASS_COLOR[classId]);
  }, [classId, profs]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ c: classId, prof }));
    } catch {
      /* storage unavailable: prefs just won't persist */
    }
  }, [classId, prof]);

  function patch(p: Partial<State>) {
    setState((s) => ({ ...s, ...p }));
  }

  function pickClass(id: ClassId) {
    markSeen(id);
    patch({ c: id, profs: false, spec: "all", cat: "all", m: undefined, q: "" });
  }

  const filtered = useMemo(
    () =>
      MACROS.filter((m) => {
        if (m.classId !== classId) return false;
        if (spec !== "all" && !m.specs.includes(spec)) return false;
        if (cat !== "all" && m.category !== cat) return false;
        if (savedOnly && !has(m.id)) return false;
        return matchesQuery(m, q);
      }),
    [classId, spec, cat, q, savedOnly, has],
  );

  const starters = meta.starters
    .map((id) => findMacro(id))
    .filter((m): m is Macro => Boolean(m))
    .filter((m) => spec === "all" || m.specs.includes(spec));

  const bookCount = MACROS.filter((m) => m.classId === classId).length;

  const sections = useMemo(() => {
    const order = meta.categories.filter((id): id is Category => id !== "all");
    const buckets = new Map<Category, Macro[]>();
    for (const m of filtered) {
      const arr = buckets.get(m.category) ?? [];
      arr.push(m);
      buckets.set(m.category, arr);
    }
    return order
      .map((id) => ({ id, label: categoryLabel(id), items: buckets.get(id) ?? [] }))
      .filter((s) => s.items.length > 0);
  }, [filtered, meta.categories]);

  const openNotes = () => {
    markSeen(classId);
    patch({ tab: "patches", profs: false, m: undefined });
  };
  const moreCurrent: MoreItem | undefined = profs ? "profs" : MORE_TABS.includes(tab) ? (tab as MoreItem) : undefined;
  const phoneTab: PhoneTab = moreCurrent ? "more" : (tab as PhoneTab);

  return (
    <div className="flex h-full flex-col">
      <PatchStrip classId={classId} onOpenNotes={openNotes} />
      <PhoneTopBar
        crest={profs ? <ProfCrest size={30} on /> : <ClassCrest id={classId} size={30} on />}
        label={profs ? "Professions" : meta.label}
        onPickClass={() => setClassSheet(true)}
        extra={phone && <UpdateButton />}
      />
      <div className="flex min-h-0 flex-1">
        {/* Class rail, like the bookmark tabs down the side of the in-game spellbook */}
        <nav
          className="relative z-[1] hidden w-[4.75rem] shrink-0 flex-col items-center gap-1.5 bg-white/[0.02] py-4 shadow-[inset_-1px_0_0_var(--color-line)] backdrop-blur-xl lg:flex"
          aria-label="Class"
        >
          <Logo className="mb-3 size-9 text-glow-hi drop-shadow-[0_0_8px_var(--cls)]" />
          {CLASS_META.map((c) => {
            const on = !profs && classId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => pickClass(c.id)}
                aria-pressed={on}
                aria-label={`${c.label}, ${changesText(latestCount(c.id))} in ${PATCHES[0].label}`}
                className="group relative grid h-14 w-full place-items-center"
              >
                <span
                  className={cn(
                    "absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-cls shadow-[0_0_10px_var(--cls)] transition-[opacity,scale] duration-300 ease-out",
                    on ? "opacity-100" : "scale-y-0 opacity-0",
                  )}
                />
                <span className="relative transition-transform duration-150 ease-out group-active:scale-95">
                  <ClassCrest id={c.id} size={42} on={on} />
                  <ChangeBadge id={c.id} seen={seen} />
                </span>
                <span className="pointer-events-none absolute left-full z-20 ml-1 rounded-md bg-[#101326] px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-white opacity-0 shadow-lg ring-1 ring-[#8f8f9a] transition-opacity group-hover:opacity-100">
                  {c.label}
                </span>
              </button>
            );
          })}
          <span className="my-1 h-px w-10 bg-line" aria-hidden />
          <button
            type="button"
            onClick={() => patch({ profs: true })}
            aria-pressed={profs}
            aria-label="Professions"
            className="group relative grid h-14 w-full place-items-center"
          >
            <span
              className={cn(
                "absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-cls shadow-[0_0_10px_var(--cls)] transition-[opacity,scale] duration-300 ease-out",
                profs ? "opacity-100" : "scale-y-0 opacity-0",
              )}
            />
            <span className="relative transition-transform duration-150 ease-out group-active:scale-95">
              <ProfCrest size={42} on={profs} />
            </span>
            <span className="pointer-events-none absolute left-full z-20 ml-1 rounded-md bg-[#101326] px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-white opacity-0 shadow-lg ring-1 ring-[#8f8f9a] transition-opacity group-hover:opacity-100">
              Professions
            </span>
          </button>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Class banner */}
          <header className="shrink-0 px-3 pt-3 max-sm:hidden sm:px-5">
            <div className="banner">
              <span key={profs ? "profs" : classId} className="sweep" aria-hidden />
              {profs ? (
                <IconArt icon={profGuide.icon} size={240} fallback={null} className="banner-art" />
              ) : (
                <ClassIcon id={classId} size={240} fallback={null} imgClassName="banner-art" />
              )}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 pt-4 sm:px-6 sm:pt-5">
                {profs ? <ProfCrest size={56} on /> : <ClassCrest id={classId} size={56} on />}
                <div key={profs ? "profs" : classId} className="dye-in min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h1 className="font-display text-3xl leading-tight font-bold tracking-[0.01em] text-white uppercase sm:text-4xl">
                      {profs ? "Professions" : meta.label}
                    </h1>
                    <span className="text-sm font-semibold text-fg-soft tabular-nums">
                      {profs ? `${PROFESSIONS.length} guides` : `${bookCount} macros`}
                    </span>
                  </div>
                  <p className="text-sm text-fg-soft">
                    {profs ? "Leveling guides from 1 to 300, with trainers, a shopping list and every step." : meta.hint}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {!phone && <UpdateButton />}
                  <p className="hidden text-right leading-tight sm:block">
                    <span className="block font-display text-base font-semibold tracking-[0.24em] text-glow-hi uppercase">Stancebook</span>
                    <span className="block text-xs tracking-[0.04em] text-fg-soft">WoW Forever macros</span>
                  </p>
                </div>
              </div>

              {/* Class picker on narrow windows */}
              <nav className="flex gap-2 overflow-x-auto px-4 pt-4 sm:px-6 lg:hidden" aria-label="Class">
                {CLASS_META.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pickClass(c.id)}
                    aria-pressed={!profs && classId === c.id}
                    aria-label={`${c.label}, ${changesText(latestCount(c.id))} in ${PATCHES[0].label}`}
                    className="relative shrink-0 p-1 transition-transform duration-150 ease-out active:scale-95"
                  >
                    <ClassCrest id={c.id} size={38} on={!profs && classId === c.id} />
                    <ChangeBadge id={c.id} seen={seen} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => patch({ profs: true })}
                  aria-pressed={profs}
                  aria-label="Professions"
                  className="relative ml-1 shrink-0 p-1 transition-transform duration-150 ease-out active:scale-95"
                >
                  <ProfCrest size={38} on={profs} />
                </button>
              </nav>

              <nav className="mt-2 flex overflow-x-auto px-2 sm:px-4" aria-label={profs ? "Professions" : "Sections"}>
                {profs ? PROFESSIONS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => patch({ prof: g.id })}
                    aria-current={prof === g.id ? "page" : undefined}
                    className="tab"
                  >
                    <img src={ICON_CDN + g.icon + ".jpg"} alt="" width={20} height={20} draggable={false} className="size-5 rounded ring-1 ring-line" />
                    {g.name}
                  </button>
                )) : TABS.map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === "patches") markSeen(classId);
                      patch({ tab: id });
                    }}
                    aria-current={tab === id ? "page" : undefined}
                    className="tab"
                  >
                    <Icon className="size-4" />
                    {label}
                  </button>
                ))}
              </nav>
            </div>
          </header>

          {profs && (
            <nav className="flex shrink-0 overflow-x-auto border-b border-line px-1 no-scrollbar sm:hidden" aria-label="Professions">
              {PROFESSIONS.map((g) => (
                <button key={g.id} type="button" onClick={() => patch({ prof: g.id })} aria-current={prof === g.id ? "page" : undefined} className="tab">
                  <img src={ICON_CDN + g.icon + ".jpg"} alt="" width={20} height={20} draggable={false} className="size-5 rounded ring-1 ring-line" />
                  {g.name}
                </button>
              ))}
            </nav>
          )}

          <main className="book flex min-h-0 flex-1 flex-col p-3 sm:px-5">
            {profs ? (
              <section className="page h-full min-h-0 overflow-y-auto">
                <div key={prof} className="page-in px-4 py-7 sm:px-10">
                  <ProfessionsView id={prof} />
                </div>
              </section>
            ) : tab === "macros" ? (
              <div className="grid h-full min-h-0 gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
                {/* Spell list */}
                <section className={cn("page min-h-0 overflow-y-auto", selected && "hidden lg:block")}>
                  <div key={classId} className="page-in flex flex-col gap-4 px-4 py-5 sm:px-6">
                    <p className="max-w-prose text-[15px] leading-relaxed text-fg-soft max-sm:hidden">{guide.intro}</p>
                    <ThisWeek classId={classId} onOpen={openNotes} />

                    <label className="relative block">
                      <span className="sr-only">Search macros</span>
                      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-faint" />
                      <input
                        type="search"
                        enterKeyHint="search"
                        value={state.q}
                        onChange={(e) => patch({ q: e.target.value })}
                        placeholder={SEARCH_HINT[classId]}
                        className="h-11 w-full rounded-xl bg-inset pr-10 pl-10 text-fg shadow-[inset_0_0_0_1px_var(--color-line)] outline-none transition-shadow duration-200 placeholder:text-fg-faint focus:shadow-[inset_0_0_0_1px_var(--cls),0_0_20px_-8px_var(--cls)]"
                      />
                      {state.q && (
                        <button
                          type="button"
                          className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center text-fg-faint hover:text-fg"
                          onClick={() => patch({ q: "" })}
                          aria-label="Clear search"
                        >
                          <X className="size-4" />
                        </button>
                      )}
                    </label>

                    <div className="flex flex-col gap-2">
                      <div className="flex gap-1.5 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:no-scrollbar sm:flex-wrap">
                        {meta.specs.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className="chip"
                            aria-pressed={spec === s.id}
                            onClick={() => patch({ spec: s.id })}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:no-scrollbar sm:flex-wrap">
                        {catOptions.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            className="chip"
                            aria-pressed={cat === c.id}
                            onClick={() => patch({ cat: c.id })}
                          >
                            {c.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="chip inline-flex items-center gap-1.5"
                          aria-pressed={savedOnly}
                          onClick={() => setSavedOnly((v) => !v)}
                        >
                          <Bookmark className="size-3.5" />
                          Saved
                        </button>
                      </div>
                    </div>

                    {filtered.length === 0 && (
                      <p className="py-10 text-center text-sm text-fg-soft">{EMPTY_HINT[classId]}</p>
                    )}

                    {sections.map((section) => (
                      <section key={section.id} className="flex flex-col gap-2">
                        <div className="flex items-center gap-3 pt-3">
                          <h2 className="font-display text-sm font-semibold tracking-[0.14em] text-white uppercase">{section.label}</h2>
                          <span className="text-xs text-fg-faint tabular-nums">{section.items.length}</span>
                          <div className="rule-ornate flex-1" />
                        </div>
                        <ul className="stagger grid gap-1 xl:grid-cols-2">
                          {section.items.map((m) => {
                            const text = macroText(m);
                            const active = selected?.id === m.id;
                            return (
                              <li key={m.id} className="group relative">
                                <button
                                  type="button"
                                  draggable
                                  onDragStart={(e) => dragMacro(e, m.id)}
                                  onClick={() => patch({ m: m.id })}
                                  aria-current={active || undefined}
                                  className="spell-row flex w-full items-center gap-3 rounded-xl p-2 pr-12 text-left"
                                >
                                  <AbilityTip ability={primaryAbility(m)}>
                                    <SpellIcon macro={m} size={46} glow={active} />
                                  </AbilityTip>
                                  <span className="min-w-0">
                                    <span className="block truncate font-semibold text-fg">{m.name}</span>
                                    <span className="block truncate text-xs text-fg-faint">
                                      Lv {m.level}
                                      {m.bind && (
                                        <>
                                          {" · "}
                                          <kbd className="rounded bg-inset px-1.5 py-px font-mono text-[0.8rem] font-bold text-glow-hi ring-1 ring-line">
                                            {m.bind}
                                          </kbd>
                                        </>
                                      )}
                                      {m.forever && <span className="font-semibold text-cls"> · Forever</span>}
                                      {m.talent && <span className="text-fg-soft"> · Talent</span>}
                                      <span className={cn("tabular-nums", text.length > 255 && "text-rust")}>
                                        {" "}· {text.length}/255
                                      </span>
                                    </span>
                                  </span>
                                </button>
                                <CopyButton
                                  text={text}
                                  size="icon-sm"
                                  variant="ghost"
                                  className="absolute top-1/2 right-1.5 -translate-y-1/2 opacity-70 group-hover:opacity-100 focus-visible:opacity-100"
                                  label={`Copy ${m.name}`}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                  </div>
                </section>

                {/* Detail, or the Forever primer */}
                <section className={cn("page min-h-0 overflow-y-auto", !selected && "hidden lg:block")}>
                  <div key={selected?.id ?? classId} className="page-in px-4 py-5 sm:px-7">
                    {selected ? (
                      <MacroDetail
                        macro={selected}
                        saved={has(selected.id)}
                        onToggleSave={() => toggle(selected.id)}
                        onBack={() => patch({ m: undefined })}
                      />
                    ) : (
                      <aside className="flex flex-col gap-4">
                        <h2 className="font-display text-2xl font-bold text-white">{guide.foreverHeading}</h2>
                        <p className="max-w-prose text-[15px] leading-relaxed text-fg-soft">{guide.foreverIntro}</p>
                        <div className="rule-ornate" />
                        <ul className="stagger flex flex-col gap-5">
                          {guide.forever.slice(0, 4).map((note) => (
                            <li key={note.title}>
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <h3 className="font-semibold text-fg">{note.title}</h3>
                                <span className="rounded-full px-2 py-0.5 text-xs font-semibold text-cls ring-1 ring-current/40">
                                  {note.tag}
                                </span>
                              </div>
                              <p className="mt-1 max-w-prose text-sm leading-relaxed text-fg-soft">{note.body}</p>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-sm text-fg-faint">
                          Pick any macro on the left to read it line by line and copy it for /macro.
                        </p>
                      </aside>
                    )}
                  </div>
                </section>
              </div>
            ) : (
              <section className="page h-full min-h-0 overflow-y-auto">
                <div key={tab + classId} className="page-in px-4 py-7 sm:px-10">
                  {tab === "abilities" ? (
                    <AbilitiesView classId={classId} onOpenMacro={(id) => patch({ tab: "macros", m: id })} />
                  ) : tab === "talents" ? (
                    <TalentsView classId={classId} />
                  ) : tab === "keybinds" ? (
                    <KeybindsView classId={classId} />
                  ) : tab === "races" ? (
                    <RacesView classId={classId} />
                  ) : tab === "armory" ? (
                    <ArmoryView classId={classId} />
                  ) : tab === "guide" ? (
                    <HowItWorks classId={classId} />
                  ) : tab === "patches" ? (
                    <PatchNotesView classId={classId} />
                  ) : (
                    <ForeverView classId={classId} />
                  )}
                </div>
              </section>
            )}
          </main>

          {/* Action bar: drag macros in */}
          {!phone && !profs && tab === "macros" && (
            <ActionBar classId={classId} starters={starters} selectedId={selected?.id} onOpen={(id) => patch({ m: id })} />
          )}
        </div>
      </div>

      <PhoneTabBar
        current={phoneTab}
        onPick={(t) => {
          if (t === "more") return setMoreSheet(true);
          if (t === "patches") return openNotes();
          patch({ tab: t, profs: false, m: undefined });
        }}
      />

      <Sheet open={classSheet} onClose={() => setClassSheet(false)} title="Pick a class">
        <div className="grid grid-cols-3 gap-2">
          {CLASS_META.map((c) => {
            const on = !profs && classId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => (pickClass(c.id), setClassSheet(false))}
                aria-pressed={on}
                aria-label={`${c.label}, ${changesText(latestCount(c.id))} in ${PATCHES[0].label}`}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl py-3 active:scale-[0.97]",
                  on ? "bg-white/[0.06] shadow-[inset_0_0_0_1px_var(--cls)]" : "bg-white/[0.02] shadow-[inset_0_0_0_1px_var(--color-line)]",
                )}
              >
                <span className="relative">
                  <ClassCrest id={c.id} size={40} on />
                  <ChangeBadge id={c.id} seen={seen} />
                </span>
                <span className="text-sm font-semibold" style={{ color: CLASS_COLOR[c.id] }}>{c.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => (patch({ profs: true }), setClassSheet(false))}
          aria-pressed={profs}
          className="mt-2 flex h-14 w-full items-center gap-3 rounded-2xl bg-white/[0.02] px-3 shadow-[inset_0_0_0_1px_var(--color-line)]"
        >
          <ProfCrest size={34} on />
          <span className="font-semibold" style={{ color: PROF_COLOR }}>Professions</span>
        </button>
      </Sheet>

      <Sheet open={moreSheet} onClose={() => setMoreSheet(false)} title="More">
        <MoreList
          current={moreCurrent}
          onPick={(id) => {
            patch(id === "profs" ? { profs: true } : { tab: id, profs: false, m: undefined });
            setMoreSheet(false);
          }}
        />
      </Sheet>
    </div>
  );
}

const MORE_TABS: Tab[] = ["abilities", "keybinds", "races", "armory", "guide", "forever"];

/** Phone only: what the newest patch changed for this class, right above the macros. */
function ThisWeek({ classId, onOpen }: { classId: ClassId; onOpen: () => void }) {
  // the newest patch that touched this class, so a quiet week still shows its last real change
  const latest = PATCHES.find((p) => PATCH_NOTES[classId][p.id]?.length) ?? PATCHES[0];
  const notes = PATCH_NOTES[classId][latest.id] ?? [];
  const label = classMeta(classId).label;
  const fresh = latest.id === PATCHES[0].id;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex flex-col gap-1.5 rounded-2xl bg-white/[0.035] p-3.5 text-left shadow-[inset_0_0_0_1px_var(--color-line)] active:bg-white/[0.06] sm:hidden"
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="font-display text-xs font-semibold tracking-[0.12em] text-cls uppercase">{fresh ? "This week" : `Latest for ${label}`} · {latest.label}</span>
        <span className="shrink-0 text-sm text-fg-soft">Notes ›</span>
      </span>
      <span className="line-clamp-2 font-semibold text-fg">{notes[0] ?? `No changes for ${label}. ${latest.summary}`}</span>
      {notes.length > 1 && <span className="text-sm text-fg-faint">+{notes.length - 1} more {label.toLowerCase()} {notes.length === 2 ? "change" : "changes"}</span>}
    </button>
  );
}

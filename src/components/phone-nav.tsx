import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, ChevronRight, Feather, Keyboard, LayoutGrid, Network, ScrollText, Shield, Sparkles, Users, Hammer } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

/** True below Tailwind's sm breakpoint, where the phone layout takes over. */
export function usePhone(): boolean {
  const q = "(max-width: 639.98px)";
  const [phone, setPhone] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

/** Bottom sheet on a native <dialog>: focus trap, Escape and the back gesture come free. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="sheet"
    >
      <div className="px-4 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" aria-hidden />
        <h2 className="mb-3 font-display text-lg font-bold text-white">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

/** Phone header: the book's name and a button that opens the class picker. */
export function PhoneTopBar({ crest, label, onPickClass, extra }: { crest: ReactNode; label: string; onPickClass: () => void; extra?: ReactNode }) {
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-line bg-[rgba(10,12,18,0.92)] px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:hidden">
      <Logo className="size-6 shrink-0 text-glow-hi" />
      <span className="font-display text-[15px] font-bold tracking-[0.16em] text-white uppercase">Stancebook</span>
      <span className="ml-auto flex items-center gap-2">
        {extra}
        <button
          type="button"
          onClick={onPickClass}
          aria-label={`Change class, now ${label}`}
          className="flex h-11 items-center gap-2 rounded-xl bg-white/[0.04] pr-2.5 pl-1.5 shadow-[inset_0_0_0_1px_var(--color-line)] active:scale-[0.97]"
        >
          {crest}
          <span className="font-semibold text-cls">{label}</span>
          <ChevronDown className="size-4 text-fg-faint" />
        </button>
      </span>
    </header>
  );
}

export type PhoneTab = "macros" | "talents" | "patches" | "more";

const BAR: [PhoneTab, string, typeof BookOpen][] = [
  ["macros", "Macros", BookOpen],
  ["talents", "Talents", Network],
  ["patches", "Notes", ScrollText],
  ["more", "More", LayoutGrid],
];

/** Four thumb-reach tabs. Everything else lives behind More. */
export function PhoneTabBar({ current, onPick }: { current: PhoneTab; onPick: (t: PhoneTab) => void }) {
  return (
    <nav
      aria-label="Sections"
      className="grid shrink-0 grid-cols-4 border-t border-line bg-[rgba(8,10,15,0.96)] pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      {BAR.map(([id, label, Icon]) => {
        const on = current === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onPick(id)}
            aria-current={on ? "page" : undefined}
            className={cn("flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold", on ? "text-cls" : "text-fg-faint")}
          >
            <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", on && "bg-white/[0.07]")}>
              <Icon className="size-[22px]" strokeWidth={1.9} />
            </span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}

export type MoreItem = "abilities" | "keybinds" | "races" | "armory" | "guide" | "forever" | "profs";

export const MORE: [MoreItem, string, string, typeof BookOpen][] = [
  ["abilities", "Abilities", "Trainer spellbook with New, Changed and Gone marks", Sparkles],
  ["keybinds", "Keybinds", "Action bar layout for keys and mouse buttons", Keyboard],
  ["armory", "Armory", "Gear and best in slot for WoW Forever", Shield],
  ["races", "Races", "Racials with Forever's changes", Users],
  ["guide", "How they work", "The 255-character rules, conditions and tricks", Feather],
  ["forever", "Forever notes", "What Forever changed for this class", ScrollText],
  ["profs", "Professions", "Leveling guides from 1 to 300", Hammer],
];

export function MoreList({ current, onPick }: { current?: MoreItem; onPick: (id: MoreItem) => void }) {
  return (
    <ul className="flex flex-col overflow-hidden rounded-2xl bg-white/[0.03] shadow-[inset_0_0_0_1px_var(--color-line)]">
      {MORE.map(([id, label, hint, Icon]) => (
        <li key={id} className="border-b border-line last:border-0">
          <button
            type="button"
            onClick={() => onPick(id)}
            aria-current={current === id ? "page" : undefined}
            className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left active:bg-white/[0.05]"
          >
            <Icon className={cn("size-5 shrink-0", current === id ? "text-cls" : "text-fg-soft")} />
            <span className="min-w-0 flex-1">
              <span className={cn("block font-semibold", current === id ? "text-cls" : "text-fg")}>{label}</span>
              <span className="block text-sm text-fg-faint">{hint}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-fg-faint" />
          </button>
        </li>
      ))}
    </ul>
  );
}

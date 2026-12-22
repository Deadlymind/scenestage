"use client";
import { type Tab, tabNames, tabs } from "./state";

/** The four sheets of settings. The arrow keys go from one to the next. */
export function Tabs({ tab, label, onTab }: { tab: Tab; label: string; onTab: (tab: Tab) => void }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((each, at) => (
        <button
          key={each}
          id={`tab-${each}`}
          type="button"
          role="tab"
          aria-selected={tab === each}
          aria-controls="panel"
          tabIndex={tab === each ? 0 : -1}
          onClick={() => onTab(each)}
          onKeyDown={(event) => {
            const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
            if (!by) return;
            event.preventDefault();
            const forward = document.documentElement.dir === "rtl" ? -by : by;
            const next = tabs[(at + forward + tabs.length) % tabs.length];
            onTab(next);
            document.getElementById(`tab-${next}`)?.focus();
          }}
        >
          {tabNames[each]}
        </button>
      ))}
    </div>
  );
}

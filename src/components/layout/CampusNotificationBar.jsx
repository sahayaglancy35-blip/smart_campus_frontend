import { useCallback, useEffect, useState } from "react";
import { BellAlertIcon, CalendarDaysIcon, MegaphoneIcon } from "@heroicons/react/24/outline";
import { getAnnouncements } from "../../api/announcements";

export default function CampusNotificationBar({ user, token, onNavigate }) {
  const [items, setItems] = useState([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const load = useCallback(async (signal) => {
    try {
      const result = await getAnnouncements(token, signal);
      setItems(result?.data || []);
      setLoadFailed(false);
    } catch (error) {
      if (error.name !== "AbortError") setLoadFailed(true);
    }
  }, [token]);

  useEffect(() => {
    if (!["STUDENT", "FACULTY"].includes(user?.role)) return undefined;
    const controller = new AbortController();
    const initialLoad = window.setTimeout(() => load(controller.signal), 0);
    const refreshId = window.setInterval(() => load(), 60_000);
    return () => {
      window.clearTimeout(initialLoad);
      controller.abort();
      window.clearInterval(refreshId);
    };
  }, [load, user?.role]);

  if (!["STUDENT", "FACULTY"].includes(user?.role) || loadFailed || items.length === 0) return null;
  const hasAlert = items.some((item) => item.category === "ALERT");

  return (
    <section
      aria-label="Campus notifications"
      className={`sticky top-16 z-20 border-b px-4 py-2.5 shadow-xs sm:px-6 lg:px-8 ${
        hasAlert ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <div className={`flex shrink-0 items-center gap-2 text-xs font-bold uppercase tracking-wide ${hasAlert ? "text-red-800" : "text-emerald-900"}`}>
          {hasAlert ? <BellAlertIcon className="h-5 w-5" /> : <MegaphoneIcon className="h-5 w-5" />}
          <span className="hidden sm:inline">Campus updates</span>
          <span className="rounded-full bg-white/80 px-2 py-0.5">{items.length}</span>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto" role="list">
          {items.map((item) => (
            <button
              key={item.announcement_id}
              type="button"
              role="listitem"
              onClick={() => onNavigate("announcements")}
              title={`${item.title}: ${item.body}`}
              className={`flex max-w-[min(78vw,420px)] shrink-0 items-center gap-2 rounded-lg border bg-white/80 px-3 py-2 text-left transition hover:bg-white ${
                item.category === "ALERT" ? "border-red-200 text-red-900" : "border-emerald-200 text-slate-800"
              }`}
            >
              {item.category === "EVENT" && <CalendarDaysIcon className="h-4 w-4 shrink-0 text-blue-700" />}
              {item.category === "ALERT" && <BellAlertIcon className="h-4 w-4 shrink-0 text-red-700" />}
              {item.category === "NOTICE" && <MegaphoneIcon className="h-4 w-4 shrink-0 text-emerald-700" />}
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide">{item.category}</span>
              <span className="truncate text-sm font-semibold">{item.title}</span>
              <span className="hidden truncate text-xs text-slate-500 md:inline">{item.body}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onNavigate("announcements")}
          className="shrink-0 rounded-lg px-2 py-2 text-xs font-semibold text-emerald-900 hover:bg-white/70"
        >
          <span className="hidden sm:inline">View all</span>
          <span className="sm:hidden" aria-label="View all announcements">All</span>
        </button>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useState } from "react";
import { getAnnouncements } from "../api/announcements";
import LoadingSpinner from "./common/LoadingSpinner";

const colors = {
  ALERT: "border-red-200 bg-red-50 text-red-800",
  EVENT: "border-blue-200 bg-blue-50 text-blue-800",
  NOTICE: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export default function AnnouncementsView({ token }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async (signal) => {
    setLoading(true); setError("");
    try { const result = await getAnnouncements(token, signal); setItems(result?.data || []); }
    catch (err) { if (err.name !== "AbortError") setError(err.message || "Unable to load announcements."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [token]);
  useEffect(() => {
    const controller = new AbortController();
    const initialLoad = window.setTimeout(() => load(controller.signal), 0);
    return () => { window.clearTimeout(initialLoad); controller.abort(); };
  }, [load]);

  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-xl font-bold text-slate-900">Campus announcements</h2><p className="mt-1 text-sm text-slate-500">Official notices, events, and urgent campus updates.</p></div>
      <button onClick={() => load()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Refresh</button>
    </div>
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}<button className="ml-3 font-semibold underline" onClick={() => load()}>Retry</button></div>}
    {loading ? <LoadingSpinner message="Loading campus announcements..." /> : !error && items.length === 0 ?
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">There are no current announcements.</div> :
      <div className="grid gap-4">{items.map((item) => <article key={item.announcement_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${colors[item.category] || colors.NOTICE}`}>{item.category}</span><span className="text-xs text-slate-500">{new Date(item.publish_at || item.created_at).toLocaleString()}</span></div>
        <h3 className="mt-3 text-lg font-bold text-slate-900">{item.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.body}</p>
        {item.expires_at && <p className="mt-4 text-xs text-slate-500">Available until {new Date(item.expires_at).toLocaleString()}</p>}
      </article>)}</div>}
  </section>;
}

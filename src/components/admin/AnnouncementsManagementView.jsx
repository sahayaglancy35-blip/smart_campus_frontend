import { useCallback, useEffect, useState } from "react";
import { deleteAnnouncement, getManagedAnnouncements, saveAnnouncement } from "../../api/announcements";
import LoadingSpinner from "../common/LoadingSpinner";

const emptyForm = { title: "", body: "", category: "NOTICE", audience: "ALL", status: "DRAFT", publish_at: "", expires_at: "" };
const localDateTime = (value) => value ? new Date(value).toISOString().slice(0, 16) : "";

export default function AnnouncementsManagementView({ token }) {
  const [items, setItems] = useState([]); const [form, setForm] = useState(emptyForm); const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const load = useCallback(async (signal) => { setLoading(true); try { const result = await getManagedAnnouncements(token, signal); setItems(result?.data || []); setError(""); } catch (err) { if (err.name !== "AbortError") setError(err.message || "Unable to load announcements."); } finally { if (!signal?.aborted) setLoading(false); } }, [token]);
  useEffect(() => {
    const controller = new AbortController();
    const initialLoad = window.setTimeout(() => load(controller.signal), 0);
    return () => { window.clearTimeout(initialLoad); controller.abort(); };
  }, [load]);
  const beginEdit = (item) => { setEditing(item.announcement_id); setForm({ title: item.title, body: item.body, category: item.category, audience: item.audience || "ALL", status: item.status, publish_at: localDateTime(item.publish_at), expires_at: localDateTime(item.expires_at) }); setNotice(""); };
  const reset = () => { setEditing(null); setForm(emptyForm); };
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const payload = { ...form, publish_at: form.publish_at ? new Date(form.publish_at).toISOString() : null, expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null };
    try { await saveAnnouncement(token, editing, payload); reset(); setNotice(editing ? "Announcement updated." : "Announcement created."); await load(); }
    catch (err) { setError(err.message || "Could not save announcement."); }
    finally { setSaving(false); }
  };
  const remove = async (item) => { if (!window.confirm(`Delete “${item.title}”?`)) return; setError(""); try { await deleteAnnouncement(token, item.announcement_id); if (editing === item.announcement_id) reset(); setNotice("Announcement deleted."); await load(); } catch (err) { setError(err.message || "Could not delete announcement."); } };
  const field = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  return <div className="grid gap-6 xl:grid-cols-[minmax(320px,0.8fr)_minmax(0,1.2fr)]">
    <form onSubmit={submit} className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div><h2 className="text-lg font-bold text-slate-900">{editing ? "Edit announcement" : "Create announcement"}</h2><p className="mt-1 text-sm text-slate-500">Draft, schedule, or publish an update to the campus feed.</p></div>
      <label className="block text-sm font-medium text-slate-700">Title<input required maxLength={180} value={form.title} onChange={(e) => field("title", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
      <label className="block text-sm font-medium text-slate-700">Message<textarea required maxLength={10000} rows={6} value={form.body} onChange={(e) => field("body", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Type<select value={form.category} onChange={(e) => field("category", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="NOTICE">Notice</option><option value="EVENT">Event</option><option value="ALERT">Urgent alert</option></select></label>
        <label className="text-sm font-medium text-slate-700">Visible to<select value={form.audience} onChange={(e) => field("audience", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="ALL">Students and faculty</option><option value="STUDENT">Students only</option><option value="FACULTY">Faculty only</option></select></label>
        <label className="text-sm font-medium text-slate-700">Status<select value={form.status} onChange={(e) => field("status", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select></label>
        <label className="text-sm font-medium text-slate-700">Publish at (optional)<input type="datetime-local" value={form.publish_at} onChange={(e) => field("publish_at", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">Expires at (optional)<input type="datetime-local" value={form.expires_at} onChange={(e) => field("expires_at", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}{notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      <div className="flex gap-2"><button disabled={saving} className="rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50">{saving ? "Saving..." : editing ? "Save changes" : "Create announcement"}</button>{editing && <button type="button" onClick={reset} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>}</div>
    </form>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-bold text-slate-900">All announcements</h2><p className="text-sm text-slate-500">{items.length} item{items.length === 1 ? "" : "s"}</p></div><button onClick={() => load()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">Refresh</button></div>
      {loading ? <LoadingSpinner message="Loading announcements..." /> : items.length === 0 ? <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">No announcements yet.</p> : <div className="space-y-3">{items.map((item) => <article key={item.announcement_id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">{item.category}</span><span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800">{item.audience === "ALL" ? "Students and faculty" : item.audience === "STUDENT" ? "Students" : "Faculty"}</span><span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800">{item.status}</span></div><span className="text-xs text-slate-500">Updated {new Date(item.updated_at).toLocaleString()}</span></div><h3 className="mt-3 font-bold text-slate-900">{item.title}</h3><p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-slate-600">{item.body}</p><div className="mt-3 flex gap-2"><button onClick={() => beginEdit(item)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700">Edit</button><button onClick={() => remove(item)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700">Delete</button></div></article>)}</div>}</section>
  </div>;
}

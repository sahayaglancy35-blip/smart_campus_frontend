import { useCallback, useEffect, useState } from "react";
import apiClient, { API_BASE_URL } from "../api/client";

const endpoint = "/attendance-workflow";
const statusTone = { PENDING: "bg-amber-100 text-amber-900", ESCALATED: "bg-violet-100 text-violet-900", APPROVED: "bg-green-100 text-green-900", REJECTED: "bg-red-100 text-red-900", CANCELLED: "bg-gray-200 text-gray-700" };

export default function AttendanceLeaveView({ token, user }) {
  const [rows, setRows] = useState([]);
  const [requests, setRequests] = useState([]);
  const [audit, setAudit] = useState([]);
  const [events, setEvents] = useState([]);
  const [advisorHistory, setAdvisorHistory] = useState([]);
  const [adminOptions, setAdminOptions] = useState({ sections: [], faculty: [], advisors: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""); 
  const [notice, setNotice] = useState("");
  const [threshold, setThreshold] = useState("75");
  const [margin, setMargin] = useState("5");
  const [maxDays, setMaxDays] = useState("3");
  const [responseHours, setResponseHours] = useState("48");
  const [sectionId, setSectionId] = useState("");
  const [advisorFacultyId, setAdvisorFacultyId] = useState("");
  const [form, setForm] = useState({ request_type: "CASUAL", start_date: "", end_date: "", reason: "", document: null });
  const student = user?.role === "STUDENT";
  const admin = user?.role === "ADMIN";

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [eligibility, leave] = await Promise.all([
        apiClient(`${endpoint}/eligibility`, { token }),
        apiClient(`${endpoint}/leave`, { token }),
      ]);
      setRows(eligibility.data || []);
      setRequests(leave.data || []);
      setThreshold(String(eligibility.policy?.minimum_percent ?? 75));
      setMargin(String(eligibility.policy?.risk_margin ?? 5));
      if (admin) {
        const [settings, log, history, options, assignmentHistory] = await Promise.all([
          apiClient(`${endpoint}/leave-settings`, { token }),
          apiClient(`${endpoint}/leave-audit`, { token }),
          apiClient(`${endpoint}/leave-events`, { token }),
          apiClient(`${endpoint}/leave-admin/options`, { token }),
          apiClient(`${endpoint}/advisor-history`, { token }),
        ]);
        setMaxDays(String(settings.data.max_advisor_days));
        setResponseHours(String(settings.data.advisor_response_hours));
        setAudit(log.data || []);
        setEvents(history.data || []);
        setAdminOptions(options.data || { sections: [], faculty: [], advisors: [] });
        setAdvisorHistory(assignmentHistory.data || []);
      }
    } catch (err) {
      setError(err.message || "Unable to load attendance information.");
    } finally {
      setLoading(false);
    }
  }, [token, admin]);
  useEffect(() => {
    const initialLoad = window.setTimeout(() => load(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [load]);

  async function submit(event) {
    event.preventDefault(); setError(""); setNotice("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => { if (value) body.append(key, value); });
      await apiClient(`${endpoint}/leave`, { token, method: "POST", body });
      setForm({ request_type: "CASUAL", start_date: "", end_date: "", reason: "", document: null });
      setNotice("Request submitted to your class advisor."); await load();
    } catch (err) { setError(err.message); }
  }
  async function decide(id, decision) {
    const comment = document.getElementById(`leave-comment-${id}`)?.value || "";
    if (decision === "REJECTED" && !comment.trim()) { setError("A comment is required to reject a request."); return; }
    try { await apiClient(`${endpoint}/leave/${id}/decision`, { token, method: "PATCH", body: { decision, comment } }); await load(); }
    catch (err) { setError(err.message); }
  }
  async function cancel(id) {
    try { await apiClient(`${endpoint}/leave/${id}/cancel`, { token, method: "PATCH", body: {} }); await load(); }
    catch (err) { setError(err.message); }
  }
  async function saveThreshold(event) {
    event.preventDefault();
    try { await apiClient(`${endpoint}/policy`, { token, method: "PUT", body: { minimum_percent: Number(threshold), risk_margin: Number(margin) } }); setNotice("Attendance settings saved."); }
    catch (err) { setError(err.message); }
  }
  async function saveLeaveSettings(event) {
    event.preventDefault();
    try { await apiClient(`${endpoint}/leave-settings`, { token, method: "PUT", body: { max_advisor_days: Number(maxDays), advisor_response_hours: Number(responseHours) } }); setNotice("Escalation settings saved."); }
    catch (err) { setError(err.message); }
  }
  async function assignAdvisor(event) {
    event.preventDefault();
    try { await apiClient(`${endpoint}/sections/${sectionId}/advisor`, { token, method: "PUT", body: { faculty_id: Number(advisorFacultyId) } }); setNotice("Class advisor assigned."); }
    catch (err) { setError(err.message); }
  }
  async function reassign(id) {
    const facultyId = Number(document.getElementById(`reassign-${id}`)?.value);
    if (!facultyId) return;
    try { await apiClient(`${endpoint}/leave/${id}/reassign`, { token, method: "PATCH", body: { advisor_faculty_id: facultyId } }); await load(); }
    catch (err) { setError(err.message); }
  }
  async function openDocument(id) {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}/leave/${id}/document`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error("You are not authorized to open this document.");
      const url = URL.createObjectURL(await response.blob()); const link = document.createElement("a"); link.href = url; link.target = "_blank"; link.rel = "noopener"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) { setError(err.message); }
  }
  function exportCsv() {
    const data = [["Student", "Subject", "Attendance %", "Status", "Classes can miss"], ...rows.map(r => [r.student_name, r.subject_name, r.percentage, r.status, r.classes_can_miss])];
    const csv = data.map(row => row.map(value => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); link.download = "attendance-eligibility.csv"; link.click(); URL.revokeObjectURL(link.href);
  }
  const actionable = requests.filter(r => (r.status === "PENDING" && !student) || (admin && r.status === "ESCALATED"));

  return <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
    <header><h1 className="text-2xl font-bold text-gray-900">Attendance & leave</h1><p className="mt-1 text-sm text-gray-600">Advisor-routed requests and subject eligibility.</p></header>
    {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</div>}
    {!student && <div className="grid gap-3 sm:grid-cols-3"><article className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Awaiting advisor</p><p className="mt-1 text-2xl font-bold text-amber-950">{requests.filter(r => r.status === "PENDING").length}</p></article><article className="rounded-2xl border border-violet-200 bg-violet-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-violet-800">Escalated to HOD</p><p className="mt-1 text-2xl font-bold text-violet-950">{requests.filter(r => r.status === "ESCALATED").length}</p></article><article className="rounded-2xl border border-green-200 bg-green-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-green-800">Approved</p><p className="mt-1 text-2xl font-bold text-green-950">{requests.filter(r => r.status === "APPROVED").length}</p></article></div>}
    {student && <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950"><strong>What happens next?</strong> Your request is sent to the class advisor assigned to your section. Longer requests, missing advisors, or a delayed response are escalated to the HOD. You can cancel while the request is pending.</div>}

    {student && <form onSubmit={submit} className="grid gap-3 rounded-2xl border bg-white p-5 md:grid-cols-2">
      <h2 className="text-lg font-semibold md:col-span-2">Apply to your class advisor</h2>
      <select className="rounded-lg border p-2" value={form.request_type} onChange={e => setForm({ ...form, request_type: e.target.value })}><option value="CASUAL">Casual</option><option value="MEDICAL">Medical</option><option value="ON_DUTY">On-duty</option></select><span />
      <label className="text-sm">From<input required type="date" className="mt-1 block w-full rounded-lg border p-2" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} /></label>
      <label className="text-sm">To<input required type="date" className="mt-1 block w-full rounded-lg border p-2" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} /></label>
      <label className="text-sm md:col-span-2">Reason<textarea required maxLength={4000} className="mt-1 block w-full rounded-lg border p-2" rows="3" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} /></label>
      <label className="text-sm md:col-span-2">Optional document<input type="file" accept="application/pdf,image/jpeg,image/png" className="mt-1 block" onChange={e => setForm({ ...form, document: e.target.files?.[0] || null })} /></label>
      <button className="w-fit rounded-lg bg-green-800 px-4 py-2 font-semibold text-white">Submit request</button>
    </form>}

    {admin && <>
      <form onSubmit={saveThreshold} className="flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-5"><h2 className="w-full text-lg font-semibold">Attendance threshold</h2><label>Minimum %<input type="number" min="0" max="100" step="0.01" className="mt-1 block rounded border p-2" value={threshold} onChange={e => setThreshold(e.target.value)} /></label><label>At-risk margin %<input type="number" min="0" max="100" step="0.01" className="mt-1 block rounded border p-2" value={margin} onChange={e => setMargin(e.target.value)} /></label><button className="rounded-lg bg-green-800 px-4 py-2 text-white">Save threshold</button><button type="button" onClick={exportCsv} className="rounded-lg border px-4 py-2">Export CSV</button></form>
      <form onSubmit={saveLeaveSettings} className="flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-5"><h2 className="w-full text-lg font-semibold">Leave escalation settings</h2><label>Maximum advisor approval days<input type="number" min="1" max="365" className="mt-1 block rounded border p-2" value={maxDays} onChange={e => setMaxDays(e.target.value)} /></label><label>Advisor response time (hours)<input type="number" min="1" max="720" className="mt-1 block rounded border p-2" value={responseHours} onChange={e => setResponseHours(e.target.value)} /></label><button className="rounded-lg bg-green-800 px-4 py-2 text-white">Save escalation settings</button></form>
      <form onSubmit={assignAdvisor} className="flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-5"><h2 className="w-full text-lg font-semibold">Assign section class advisor</h2><label>Section<select required className="mt-1 block min-w-64 rounded border p-2" value={sectionId} onChange={e => setSectionId(e.target.value)}><option value="">Choose a section</option>{adminOptions.sections.map(s => <option key={s.section_id} value={s.section_id}>{s.subject_code} · {s.section_code} — {s.subject_name}</option>)}</select></label><label>Faculty advisor<select required className="mt-1 block min-w-64 rounded border p-2" value={advisorFacultyId} onChange={e => setAdvisorFacultyId(e.target.value)}><option value="">Choose an advisor</option>{adminOptions.faculty.map(f => <option key={f.faculty_id} value={f.faculty_id}>{f.full_name}{f.employee_code ? ` · ${f.employee_code}` : ""}</option>)}</select></label><button className="rounded-lg bg-green-800 px-4 py-2 text-white">Assign advisor</button></form>
    </>}

    <section className="overflow-x-auto rounded-2xl border bg-white"><h2 className="p-5 text-lg font-semibold">{student ? "My subject eligibility" : "At-risk and not-eligible students"}</h2>{loading ? <p className="p-5">Loading attendance…</p> : rows.length === 0 ? <p className="px-5 pb-5 text-sm text-gray-600">No attendance records are available yet.</p> : <table className="w-full text-left text-sm"><thead className="bg-gray-50"><tr>{!student && <th className="p-3">Student</th>}<th className="p-3">Subject</th><th className="p-3">Attendance</th><th className="p-3">Status</th><th className="p-3">Can miss</th></tr></thead><tbody>{rows.filter(r => student || r.status !== "ELIGIBLE").map((r, i) => <tr className="border-t" key={`${r.student_id}-${r.subject_id}-${i}`}>{!student && <td className="p-3">{r.student_name}</td>}<td className="p-3">{r.subject_name}</td><td className="p-3">{r.percentage}%</td><td className="p-3">{r.status}</td><td className="p-3">{r.classes_can_miss}</td></tr>)}</tbody></table>}</section>

    <section className="rounded-2xl border bg-white p-5"><h2 className="mb-3 text-lg font-semibold">{user?.role === "FACULTY" ? "Advisor queue and HOD escalations" : "Leave requests"}</h2>{loading ? <p>Loading requests…</p> : requests.length === 0 ? <p className="text-sm text-gray-600">No requests yet.</p> : <div className="space-y-3">{requests.map(r => <article key={r.request_id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><strong>{r.student_name || r.request_type}</strong><span className="ml-2 text-xs">{r.request_type} · Section {r.section_code || r.section_id} · {String(r.start_date).slice(0, 10)} – {String(r.end_date).slice(0, 10)}</span><span className={`ml-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone[r.status] || "bg-gray-100 text-gray-700"}`}>{r.status}</span><p className="mt-2 text-sm text-gray-600">{r.reason}</p>{student && <p className="mt-1 text-xs font-medium text-gray-600">{r.status === "PENDING" ? `With class advisor${r.advisor_name ? ` ${r.advisor_name}` : ""}` : r.status === "ESCALATED" ? "Escalated to HOD for review" : r.status === "APPROVED" ? "Approved; matching absences have been excused" : "Request closed"}</p>}{r.escalation_reason && <p className="text-xs text-amber-800">{r.escalation_reason}</p>}{r.faculty_comment && <p className="text-xs text-gray-500">Decision comment: {r.faculty_comment}</p>}</div>
      {r.has_document && <button onClick={() => openDocument(r.request_id)} className="rounded-lg border px-3 py-2">Open supporting document</button>}
      {student && r.status === "PENDING" && <button onClick={() => cancel(r.request_id)} className="rounded-lg border px-3 py-2">Cancel request</button>}
      {actionable.some(a => a.request_id === r.request_id) && <div className="flex flex-wrap gap-2"><input id={`leave-comment-${r.request_id}`} placeholder={r.status === "ESCALATED" ? "HOD comment" : "Comment if rejecting"} className="rounded-lg border px-2 py-1" /><button onClick={() => decide(r.request_id, "APPROVED")} className="rounded-lg bg-green-700 px-3 py-2 text-white">Approve</button><button onClick={() => decide(r.request_id, "REJECTED")} className="rounded-lg border px-3 py-2">Reject</button></div>}
      {admin && ["PENDING", "ESCALATED"].includes(r.status) && <div className="mt-2 flex flex-wrap gap-2"><select id={`reassign-${r.request_id}`} className="rounded-lg border px-2 py-1"><option value="">Reassign to current section advisor…</option>{adminOptions.advisors.filter(a => Number(a.section_id) === Number(r.section_id)).map(a => <option key={a.faculty_id} value={a.faculty_id}>{a.full_name}</option>)}</select><button onClick={() => reassign(r.request_id)} className="rounded-lg border px-3 py-2">Reassign request</button></div>}</div></article>)}</div>}</section>

    {admin && <section className="overflow-x-auto rounded-2xl border bg-white p-5"><h2 className="mb-3 text-lg font-semibold">Excused attendance audit log</h2>{audit.length === 0 ? <p className="text-sm text-gray-600">No audit entries yet.</p> : <table className="w-full text-left text-sm"><thead><tr><th className="p-2">Student</th><th className="p-2">Request</th><th className="p-2">Original</th><th className="p-2">Changed by</th><th className="p-2">Reason</th><th className="p-2">When</th></tr></thead><tbody>{audit.map(a => <tr className="border-t" key={a.audit_id}><td className="p-2">{a.student_name}</td><td className="p-2">{a.request_id}</td><td className="p-2">{a.original_status}</td><td className="p-2">{a.changed_by_name || a.changed_by}</td><td className="p-2">{a.reason}</td><td className="p-2">{String(a.changed_at)}</td></tr>)}</tbody></table>}</section>}
    {admin && <section className="overflow-x-auto rounded-2xl border bg-white p-5"><h2 className="mb-3 text-lg font-semibold">Leave request timeline</h2>{events.length === 0 ? <p className="text-sm text-gray-600">No request history yet.</p> : <table className="w-full text-left text-sm"><thead><tr><th className="p-2">Student</th><th className="p-2">Request</th><th className="p-2">Event</th><th className="p-2">State</th><th className="p-2">By</th><th className="p-2">Details</th><th className="p-2">When</th></tr></thead><tbody>{events.map(event => <tr className="border-t" key={event.event_id}><td className="p-2">{event.student_name}</td><td className="p-2">{event.request_id}</td><td className="p-2">{event.event_type}</td><td className="p-2">{event.from_status || "—"} → {event.to_status}</td><td className="p-2">{event.actor_name} ({event.actor_role})</td><td className="p-2">{event.details}</td><td className="p-2">{String(event.created_at)}</td></tr>)}</tbody></table>}</section>}
    {admin && <section className="overflow-x-auto rounded-2xl border bg-white p-5"><h2 className="mb-3 text-lg font-semibold">Advisor assignment history</h2>{advisorHistory.length === 0 ? <p className="text-sm text-gray-600">No advisor assignment changes yet.</p> : <table className="w-full text-left text-sm"><thead><tr><th className="p-2">Section</th><th className="p-2">Previous advisor</th><th className="p-2">New advisor</th><th className="p-2">Changed by</th><th className="p-2">Reason</th><th className="p-2">When</th></tr></thead><tbody>{advisorHistory.map(entry => <tr className="border-t" key={entry.history_id}><td className="p-2">{entry.section_code}</td><td className="p-2">{entry.previous_advisor}</td><td className="p-2">{entry.new_advisor}</td><td className="p-2">{entry.changed_by_name}</td><td className="p-2">{entry.reason}</td><td className="p-2">{String(entry.changed_at)}</td></tr>)}</tbody></table>}</section>}
  </div>;
}

import { useCallback, useEffect, useState } from "react";
import {
  Bars3Icon,
  ArrowPathIcon,
  BellIcon,
  BellAlertIcon,
  CalendarDaysIcon,
  MegaphoneIcon,
} from "@heroicons/react/24/outline";
import ProfileModal from "../common/ProfileModal";
import Avatar from "../common/Avatar";
import UniversityLogo from "../common/UniversityLogo";
import { getPhotoPath } from "../../utils/photo";
import { getAnnouncements } from "../../api/announcements";

/* ================================================================
   HEADER
   Props:
   - user            logged-in user object
   - onToggleSidebar opens the sidebar on small screens
   - activeTitle     current page title shown next to the user
                     (pageTitle is also accepted)
   - onRefresh       optional; if not given, the refresh button
                     reloads the page
   Clicking the avatar circle opens the profile popup.
================================================================= */
export function Header({ user, token, onNavigate, onToggleSidebar, onRefresh }) {
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const notificationKey = `ju_campus_notifications_read_${user?.user_id || user?.username || "user"}`;
  const [lastReadAt, setLastReadAt] = useState(() => {
    try { return Number(localStorage.getItem(notificationKey)) || 0; } catch { return 0; }
  });

  const loadNotifications = useCallback(async (signal) => {
    try {
      const result = await getAnnouncements(token, signal);
      setNotifications(result?.data || []);
      setNotificationError("");
    } catch (error) {
      if (error.name !== "AbortError") setNotificationError(error.message || "Unable to load notifications.");
    }
  }, [token]);

  useEffect(() => {
    if (!["STUDENT", "FACULTY"].includes(user?.role)) return undefined;
    const controller = new AbortController();
    const initialLoad = window.setTimeout(() => loadNotifications(controller.signal), 0);
    const refreshId = window.setInterval(() => loadNotifications(), 60_000);
    return () => {
      window.clearTimeout(initialLoad);
      controller.abort();
      window.clearInterval(refreshId);
    };
  }, [loadNotifications, user?.role]);

  const openNotifications = () => {
    if (showNotifications) {
      setShowNotifications(false);
      return;
    }
    const now = Date.now();
    setLastReadAt(now);
    try { localStorage.setItem(notificationKey, String(now)); } catch { /* Ignore storage errors */ }
    setShowNotifications(true);
  };

  const unreadCount = notifications.filter((item) => new Date(item.created_at).getTime() > lastReadAt).length;

  const roleDisplay = {
    STUDENT: "Student",
    FACULTY: "Faculty Member",
    ADMIN: "Administrator",
  };

  const role = user?.role || "STUDENT";

  const handleRefresh = () => {
    if (onRefresh) {
      onRefresh();
    } else {
      window.location.reload();
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 shadow-xs sm:px-6 lg:px-8">
      {/* Left: menu button (mobile) + brand */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 md:hidden"
          aria-label="Open sidebar"
        >
          <Bars3Icon className="h-6 w-6" />
        </button>

        <div className="flex items-center gap-2.5">
          <UniversityLogo className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-xs" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-green-950 sm:text-lg">
                Joy University
              </span>
              <span className="hidden rounded bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800 sm:inline-block">
                ERP
              </span>
            </div>
            <p className="hidden text-xs font-medium text-gray-500 sm:block">
              Smart Campus Management System
            </p>
          </div>
        </div>
      </div>

      {/* Right: refresh, page title, user */}
      <div className="flex items-center gap-4">
        {["STUDENT", "FACULTY"].includes(role) && (
          <div className="relative">
            <button
              type="button"
              onClick={openNotifications}
              aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
              aria-expanded={showNotifications}
              aria-haspopup="dialog"
              title="Notifications"
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl border bg-white shadow-xs transition hover:bg-gray-50 ${
                showNotifications ? "border-green-300 text-green-800" : "border-gray-200 text-gray-600 hover:text-green-800"
              }`}
            >
              {unreadCount > 0 ? <BellAlertIcon className="h-5 w-5" /> : <BellIcon className="h-5 w-5" />}
              {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </button>
            {showNotifications && (
              <div role="dialog" aria-label="Campus notifications" className="absolute right-0 z-50 mt-2 w-[min(92vw,400px)] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                  <div><h2 className="text-sm font-bold text-gray-900">Campus notifications</h2><p className="text-xs text-gray-500">{notifications.length} published update{notifications.length === 1 ? "" : "s"}</p></div>
                  <button type="button" onClick={() => setShowNotifications(false)} className="rounded-lg px-2 py-1 text-xs font-semibold text-gray-500 hover:bg-gray-100">Close</button>
                </div>
                <div className="max-h-[min(60vh,420px)] overflow-y-auto">
                  {notificationError ? <div role="alert" className="p-4 text-sm text-red-700">{notificationError}<button type="button" onClick={() => loadNotifications()} className="ml-2 font-semibold underline">Retry</button></div> : notifications.length === 0 ? <p className="p-6 text-center text-sm text-gray-500">No campus updates right now.</p> : notifications.map((item) => (
                    <button key={item.announcement_id} type="button" onClick={() => { setShowNotifications(false); onNavigate?.("announcements"); }} className="flex w-full gap-3 border-b border-gray-100 px-4 py-3 text-left transition hover:bg-gray-50">
                      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.category === "ALERT" ? "bg-red-100 text-red-700" : item.category === "EVENT" ? "bg-blue-100 text-blue-700" : "bg-emerald-100 text-emerald-700"}`}>
                        {item.category === "ALERT" ? <BellAlertIcon className="h-5 w-5" /> : item.category === "EVENT" ? <CalendarDaysIcon className="h-5 w-5" /> : <MegaphoneIcon className="h-5 w-5" />}
                      </span>
                      <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-gray-900">{item.title}</span>{new Date(item.created_at).getTime() > lastReadAt && <span aria-label="Unread" className="h-2 w-2 shrink-0 rounded-full bg-green-600" />}</span><span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-gray-500">{item.category} · {new Date(item.publish_at || item.created_at).toLocaleString()}</span><span className="mt-1 line-clamp-2 block whitespace-pre-wrap text-xs leading-5 text-gray-600">{item.body}</span></span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => { setShowNotifications(false); onNavigate?.("announcements"); }} className="w-full bg-gray-50 px-4 py-3 text-sm font-semibold text-green-800 hover:bg-green-50">View all announcements</button>
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={handleRefresh}
          aria-label="Refresh"
          title="Refresh"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-xs transition hover:bg-gray-50 hover:text-green-800"
        >
          <ArrowPathIcon className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold leading-tight text-gray-900">
              {user?.name || "Authenticated User"}
            </p>
            <p className="text-xs font-medium text-green-700">
              {roleDisplay[role] || role}
            </p>
          </div>

          {/* Clicking the avatar opens the profile popup */}
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            aria-label="View my profile"
            title="View my profile"
            className="flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-green-600/20 transition hover:scale-105 hover:ring-green-600/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
          >
            <Avatar
              src={getPhotoPath(user)}
              version={user?.photoVersion}
              name={user?.name}
              size="sm"
            />
          </button>
        </div>
      </div>

      <ProfileModal
        isOpen={showProfile}
        user={user}
        onClose={() => setShowProfile(false)}
      />
    </header>
  );
}

export default Header;

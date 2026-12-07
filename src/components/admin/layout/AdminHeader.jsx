import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bars3Icon,
  ArrowPathIcon,
  BellIcon,
} from "@heroicons/react/24/outline";
import ProfileModal from "../../common/ProfileModal";
import Avatar from "../../common/Avatar";
import UniversityLogo from "../../common/UniversityLogo";
import { getPhotoPath } from "../../../utils/photo";
import {
  decideCreditRequest,
  getAdminCreditNotifications,
} from "../../../api/credits";

export function AdminHeader({
  user,
  token,
  title,
  subtitle,
  onOpenMobileMenu,
  onRefresh,
  onNavigate,
  refreshTrigger = 0,
}) {
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [acquisitionMode, setAcquisitionMode] = useState("REQUEST_ONLY");
  const [poolBalance, setPoolBalance] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [notifError, setNotifError] = useState("");
  const dropdownRef = useRef(null);

  const loadNotifications = useCallback(async (signal) => {
    if (!token || user?.role !== "ADMIN") return;
    try {
      const response = await getAdminCreditNotifications(token, signal);
      if (signal?.aborted) return;
      const data = response?.data || {};
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      if (data.acquisition_mode) setAcquisitionMode(data.acquisition_mode);
      setPoolBalance(Number(data.credit_pool_balance || 0));
      setNotifError("");
    } catch (err) {
      if (err?.name !== "AbortError") {
        // Keep background polling quiet unless dropdown action failed
      }
    }
  }, [token, user?.role]);

  useEffect(() => {
    if (!token || user?.role !== "ADMIN") return undefined;
    const controller = new AbortController();

    getAdminCreditNotifications(token, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        const data = response?.data || {};
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        if (data.acquisition_mode) setAcquisitionMode(data.acquisition_mode);
        setPoolBalance(Number(data.credit_pool_balance || 0));
        setNotifError("");
      })
      .catch(() => {});

    const intervalId = window.setInterval(() => {
      loadNotifications();
    }, 15000);

    const handleCreditsUpdated = () => {
      loadNotifications();
    };
    window.addEventListener("ju:credits-updated", handleCreditsUpdated);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
      window.removeEventListener("ju:credits-updated", handleCreditsUpdated);
    };
  }, [token, user?.role, refreshTrigger, loadNotifications]);

  useEffect(() => {
    if (!showNotifications) return undefined;
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showNotifications]);

  const handleOpenCreditsPage = () => {
    try {
      sessionStorage.setItem("ju_academics_tab", "credits");
    } catch {
      // Ignore storage errors
    }
    setShowNotifications(false);
    window.dispatchEvent(new CustomEvent("ju:open-credits-tab"));
    onNavigate?.("/admin/academics");
  };

  const handleQuickDecision = async (request, decision) => {
    if (!token) return;
    setBusyId(request.request_id);
    setNotifError("");
    try {
      await decideCreditRequest(token, request.request_id, decision);
      await loadNotifications();
      window.dispatchEvent(new CustomEvent("ju:credits-updated"));
    } catch (err) {
      setNotifError(err.message || "Unable to update credit request");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 shadow-xs sm:px-6 lg:px-8">
      {/* Left: Mobile hamburger & Page Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Bars3Icon className="h-6 w-6" />
        </button>

        <UniversityLogo className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-xs" />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-green-950">
              {title}
            </h1>
            <span className="hidden sm:inline-flex items-center rounded bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">
              Admin Console
            </span>
          </div>
          {subtitle && (
            <p className="hidden text-xs text-gray-500 sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Right Actions: Notifications, Refresh, User display, and Clickable Avatar opening ProfileModal */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Credit Request Notification Bell */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications((prev) => !prev);
              loadNotifications();
            }}
            aria-label="Faculty credit request notifications"
            title="Faculty credit request notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-xs transition hover:bg-gray-50 hover:text-green-800"
          >
            <BellIcon className="h-5 w-5" />
            {notifications.length > 0 && (
              <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-xs">
                {notifications.length > 99 ? "99+" : notifications.length}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-gray-200 bg-white shadow-xl z-40 overflow-hidden">
              <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/80 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Credit Notifications</h3>
                  <p className="text-[11px] text-gray-500">
                    {notifications.length} pending faculty credit {notifications.length === 1 ? "request" : "requests"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenCreditsPage}
                  className="text-xs font-semibold text-green-800 hover:underline"
                >
                  Open Credits
                </button>
              </div>

              {notifError && (
                <div className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
                  {notifError}
                </div>
              )}

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                {notifications.length === 0 ? (
                  <p className="p-6 text-center text-xs text-gray-500">
                    No pending faculty credit requests.
                  </p>
                ) : (
                  notifications.map((req) => {
                    const blockedByPool =
                      acquisitionMode !== "REQUEST_ONLY" &&
                      poolBalance < Number(req.amount);
                    return (
                      <div key={req.request_id} className="p-3.5 hover:bg-gray-50/70 transition space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-gray-900">
                              {req.full_name}
                              {req.employee_code ? (
                                <span className="ml-1 font-normal text-gray-500">({req.employee_code})</span>
                              ) : null}
                            </p>
                            <p className="text-xs text-gray-700 mt-0.5">
                              Requested <span className="font-semibold text-green-800">{Number(req.amount)} credits</span>
                            </p>
                            {req.reason && (
                              <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2">
                                {req.reason}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Pending
                          </span>
                        </div>

                        {blockedByPool && (
                          <p className="text-[11px] font-medium text-amber-800">
                            Pool balance ({poolBalance}) is below requested credits. Top up pool in Credits Offering.
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[10px] text-gray-400">
                            {req.created_at ? new Date(req.created_at).toLocaleString() : ""}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === req.request_id || blockedByPool}
                              onClick={() => handleQuickDecision(req, "APPROVED")}
                              className="rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              {busyId === req.request_id ? "..." : "Approve"}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.request_id}
                              onClick={() => handleQuickDecision(req, "REJECTED")}
                              className="rounded-md border border-rose-300 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-gray-100 bg-gray-50/70 px-4 py-2.5">
                <button
                  type="button"
                  onClick={handleOpenCreditsPage}
                  className="w-full rounded-lg bg-green-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-900 transition"
                >
                  Manage All in Credits Offering &rarr;
                </button>
              </div>
            </div>
          )}
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={() => {
              onRefresh();
              loadNotifications();
            }}
            aria-label="Refresh administrative data"
            title="Refresh administrative data"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-xs transition hover:bg-gray-50 hover:text-green-800"
          >
            <ArrowPathIcon className="h-5 w-5" />
          </button>
        )}

        {/* User Info Chip */}
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold leading-tight text-gray-900">
              {user?.name || user?.username || "Administrator"}
            </p>
            <p className="text-xs font-medium text-green-700">Administrator</p>
          </div>

          {/* Clickable Avatar Opening ProfileModal */}
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            aria-label="View and edit administrator profile"
            title="View and edit administrator profile"
            className="flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-green-600/20 transition hover:scale-105 hover:ring-green-600/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
          >
            <Avatar
              src={getPhotoPath(user)}
              version={user?.photoVersion}
              name={user?.name || user?.username || "Admin"}
              size="sm"
            />
          </button>
        </div>
      </div>

      {/* Embedded Profile Modal for Admin Profile Viewing and Editing */}
      <ProfileModal
        isOpen={showProfile}
        user={user}
        onClose={() => setShowProfile(false)}
      />
    </header>
  );
}

export default AdminHeader;
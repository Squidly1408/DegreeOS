import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Bell, ChevronDown, Command, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { formatRelativeDate, getDaysUntil } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/hooks/useNotifications";
import { useAssignments } from "@/hooks/useAssignments";
import { markAsRead, markAllAsRead } from "@/services/notifications.service";
import type { Notification } from "@/types";

interface TopbarProps {
  onSearchOpen: () => void;
}

const semesterOptions = ["Semester 1, 2025", "Semester 2, 2025", "Semester 1, 2026"];

const notifIcons: Record<string, string> = {
  deadline: "🔔",
  feedback: "✅",
  warning: "⚠️",
  reminder: "💡",
  info: "ℹ️",
};

export function Topbar({ onSearchOpen }: TopbarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [semester, setSemester] = useState(semesterOptions[0]);
  const [semesterOpen, setSemesterOpen] = useState(false);
  const { profile, currentUser } = useAuth();
  const { notifications, unreadCount } = useNotifications();
  const { assignments } = useAssignments();
  const navigate = useNavigate();

  // Compute deadline alerts from live assignment data
  const deadlineAlerts = useMemo<Notification[]>(() => {
    return assignments
      .filter(a => a.status !== "submitted" && a.status !== "graded")
      .map(a => {
        const days = getDaysUntil(a.dueDate);
        if (days < 0) return { id: `dl-${a.id}`, type: "deadline" as const, title: `${a.title} is overdue`, message: `${a.courseCode} — was due ${Math.abs(days)} day${Math.abs(days) !== 1 ? "s" : ""} ago`, timestamp: new Date().toISOString(), read: false, link: `/assignments/${a.id}` };
        if (days === 0) return { id: `dl-${a.id}`, type: "warning" as const, title: `${a.title} is due today!`, message: `${a.courseCode} · ${a.weighting}% weighting`, timestamp: new Date().toISOString(), read: false, link: `/assignments/${a.id}` };
        if (days <= 3) return { id: `dl-${a.id}`, type: "deadline" as const, title: `${a.title} due in ${days} day${days !== 1 ? "s" : ""}`, message: `${a.courseCode} · ${a.weighting}% weighting`, timestamp: new Date().toISOString(), read: false, link: `/assignments/${a.id}` };
        if (days <= 7) return { id: `dl-${a.id}`, type: "reminder" as const, title: `${a.title} due in ${days} days`, message: `${a.courseCode} · ${a.weighting}% weighting`, timestamp: new Date().toISOString(), read: false, link: `/assignments/${a.id}` };
        return null;
      })
      .filter(Boolean) as Notification[];
  }, [assignments]);

  const allNotifications = useMemo(() => {
    // Merge: deadline alerts first, then Firestore notifications (dedupe by assignment link)
    const seenLinks = new Set(notifications.map(n => n.link).filter(Boolean));
    const freshAlerts = deadlineAlerts.filter(a => !seenLinks.has(a.link));
    return [...freshAlerts, ...notifications];
  }, [deadlineAlerts, notifications]);

  const totalUnread = unreadCount + deadlineAlerts.length;

  const initials = profile?.name
    ? profile.name.split(" ").map(n => n[0]).join("").toUpperCase()
    : "?";

  async function handleMarkAllRead() {
    if (!currentUser) return;
    await markAllAsRead(currentUser.uid);
  }

  async function handleNotifClick(notifId: string, link?: string) {
    if (!currentUser) return;
    await markAsRead(currentUser.uid, notifId);
    if (link) { navigate(link); setNotifOpen(false); }
  }

  return (
    <header className="h-[60px] flex items-center justify-between px-6 border-b border-white/[0.06] bg-[#080a12]/80 backdrop-blur-xl flex-shrink-0 gap-4">
      <button
        onClick={onSearchOpen}
        className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.07] hover:border-white/[0.1] transition-all duration-200 text-white/40 hover:text-white/60 min-w-[260px] max-w-xs"
      >
        <Search size={14} />
        <span className="flex-1 text-left text-sm">Search everything...</span>
        <div className="flex items-center gap-1 bg-white/[0.06] rounded px-1.5 py-0.5">
          <Command size={10} />
          <span className="text-[10px]">K</span>
        </div>
      </button>

      <div className="flex items-center gap-2">
        {/* Semester selector */}
        <div className="relative">
          <button
            onClick={() => setSemesterOpen(!semesterOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.07] transition-all duration-200 text-white/70 text-xs font-medium"
          >
            <Sparkles size={12} className="text-indigo-400" />
            {profile?.semester || semester}
            <ChevronDown size={12} className="text-white/30" />
          </button>
          <AnimatePresence>
            {semesterOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full mt-2 w-52 glass rounded-xl overflow-hidden shadow-xl border border-white/[0.08] z-50"
              >
                {semesterOptions.map(opt => (
                  <button
                    key={opt}
                    onClick={() => { setSemester(opt); setSemesterOpen(false); }}
                    className={cn(
                      "w-full text-left px-4 py-2.5 text-xs hover:bg-white/[0.06] transition-colors",
                      semester === opt ? "text-indigo-400 bg-indigo-500/10" : "text-white/60"
                    )}
                  >
                    {opt}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className="relative p-2 rounded-lg hover:bg-white/[0.06] transition-colors text-white/50 hover:text-white/80"
          >
            <Bell size={17} />
            {totalUnread > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-indigo-500 rounded-full" />
            )}
          </button>
          <AnimatePresence>
            {notifOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full mt-2 w-80 glass rounded-xl overflow-hidden shadow-xl border border-white/[0.08] z-50"
                >
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <span className="text-sm font-semibold text-white/90">Notifications</span>
                    {totalUnread > 0 && (
                      <span className="text-xs bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full">{totalUnread} new</span>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {allNotifications.length === 0 ? (
                      <p className="text-xs text-white/40 text-center py-8">No notifications</p>
                    ) : allNotifications.slice(0, 20).map(notif => (
                      <div
                        key={notif.id}
                        onClick={() => handleNotifClick(notif.id, notif.link)}
                        className={cn(
                          "px-4 py-3 hover:bg-white/[0.04] transition-colors cursor-pointer border-b border-white/[0.04] last:border-0",
                          !notif.read && "bg-indigo-500/5"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-base mt-0.5">{notifIcons[notif.type] || "ℹ️"}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-white/80">{notif.title}</p>
                            <p className="text-xs text-white/40 mt-0.5 line-clamp-2">{notif.message}</p>
                            <p className="text-[10px] text-white/25 mt-1">{formatRelativeDate(notif.timestamp)}</p>
                          </div>
                          {!notif.read && <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 flex-shrink-0" />}
                        </div>
                      </div>
                    ))}
                  </div>
                  {unreadCount > 0 && (
                    <div className="px-4 py-2 border-t border-white/[0.06]">
                      <button onClick={handleMarkAllRead} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
                        Mark Firestore notifications as read
                      </button>
                    </div>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Profile */}
        <button onClick={() => navigate("/settings")} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.06] transition-colors">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
            {initials}
          </div>
          <ChevronDown size={13} className="text-white/30" />
        </button>
      </div>
    </header>
  );
}

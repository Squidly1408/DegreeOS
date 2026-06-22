import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Calendar, BookOpen, ClipboardList, FolderOpen,
  BrainCircuit, StickyNote, Layers, GitBranch, BarChart3,
  GraduationCap, Search, Settings, ChevronLeft, ChevronRight, LogOut, Timer, TableProperties
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useAssignments } from "@/hooks/useAssignments";
import toast from "react-hot-toast";

interface NavItem {
  path: string;
  icon: React.ReactNode;
  label: string;
  badge?: number | string;
}

function useNavItems() {
  const { assignments } = useAssignments();
  const activeCount = assignments.filter(a => a.status === "in_progress" || a.status === "not_started").length;

  return [
    { path: "/", icon: <LayoutDashboard size={17} />, label: "Dashboard" },
    { path: "/calendar", icon: <Calendar size={17} />, label: "Calendar" },
    { path: "/timetable", icon: <TableProperties size={17} />, label: "Timetable" },
    { path: "/courses", icon: <BookOpen size={17} />, label: "Courses" },
    { path: "/assignments", icon: <ClipboardList size={17} />, label: "Assignments", badge: activeCount || undefined },
    { path: "/vault", icon: <FolderOpen size={17} />, label: "File Vault" },
    { path: "/ai-marker", icon: <BrainCircuit size={17} />, label: "AI Marker", badge: "AI" },
    { path: "/notes", icon: <StickyNote size={17} />, label: "Notes" },
    { path: "/flashcards", icon: <Layers size={17} />, label: "Flashcards" },
    { path: "/pomodoro", icon: <Timer size={17} />, label: "Study Timer" },
    { path: "/knowledge-graph", icon: <GitBranch size={17} />, label: "Knowledge Graph" },
    { path: "/analytics", icon: <BarChart3 size={17} />, label: "Analytics" },
    { path: "/degree-progress", icon: <GraduationCap size={17} />, label: "Degree Progress" },
    { path: "/search", icon: <Search size={17} />, label: "Search" },
    { path: "/settings", icon: <Settings size={17} />, label: "Settings" },
  ] as NavItem[];
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, logout } = useAuth();
  const navItems = useNavItems();

  const initials = profile?.name
    ? profile.name.split(" ").map(n => n[0]).join("").toUpperCase()
    : "?";

  async function handleLogout() {
    try {
      await logout();
      navigate("/login");
      toast.success("Signed out");
    } catch {
      toast.error("Sign out failed");
    }
  }

  return (
    <motion.aside
      animate={{ width: collapsed ? 64 : 240 }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      className="flex-shrink-0 h-screen flex flex-col border-r border-white/[0.06] bg-[#080a12] relative z-10 overflow-hidden"
    >
      {/* Logo */}
      <div className="flex items-center h-[60px] px-4 border-b border-white/[0.06] flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-glow">
            <GraduationCap size={16} className="text-white" />
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <span className="text-sm font-bold gradient-text whitespace-nowrap">DegreeOS</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto overflow-x-hidden">
        {navItems.map((item) => {
          const isActive = item.path === "/"
            ? location.pathname === "/"
            : location.pathname.startsWith(item.path);

          return (
            <NavLink key={item.path} to={item.path}>
              <div
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-all duration-200 relative group",
                  isActive
                    ? "bg-indigo-600/20 text-white border border-indigo-500/20"
                    : "text-white/50 hover:text-white/90 hover:bg-white/[0.05]"
                )}
              >
                <span className={cn("flex-shrink-0", isActive ? "text-indigo-400" : "")}>
                  {item.icon}
                </span>

                <AnimatePresence>
                  {!collapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 whitespace-nowrap truncate"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>

                {!collapsed && item.badge !== undefined && (
                  <span className={cn(
                    "text-xs px-1.5 py-0.5 rounded-full font-medium",
                    item.badge === "AI"
                      ? "bg-gradient-to-r from-indigo-500 to-purple-500 text-white"
                      : "bg-white/10 text-white/60"
                  )}>
                    {item.badge}
                  </span>
                )}

                {collapsed && (
                  <div className="absolute left-full ml-2 px-2 py-1 rounded-md bg-[#1a1d2e] border border-white/10 text-xs text-white/80 whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 shadow-xl">
                    {item.label}
                  </div>
                )}
              </div>
            </NavLink>
          );
        })}
      </nav>

      {/* User section */}
      <div className="px-2 py-3 border-t border-white/[0.06] flex-shrink-0 space-y-0.5">
        <div className={cn(
          "flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors",
          collapsed && "justify-center"
        )}>
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center flex-shrink-0 text-xs font-bold text-white">
            {initials}
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="overflow-hidden min-w-0 flex-1"
              >
                <p className="text-xs font-medium text-white/80 truncate">{profile?.name || "Student"}</p>
                <p className="text-[10px] text-white/40 truncate">{profile?.degree || profile?.university || "DegreeOS"}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {!collapsed && (
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut size={14} />
            <span className="text-xs">Sign Out</span>
          </button>
        )}
      </div>

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-16 w-6 h-6 rounded-full bg-[#111320] border border-white/10 flex items-center justify-center text-white/40 hover:text-white/80 hover:border-white/20 transition-all z-20 shadow-lg"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </motion.aside>
  );
}

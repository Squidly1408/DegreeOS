import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, BookOpen, ClipboardList, StickyNote, X, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCourses } from "@/hooks/useCourses";
import { useAssignments } from "@/hooks/useAssignments";
import { useNotes } from "@/hooks/useNotes";
import { cn } from "@/lib/utils";

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  type: "course" | "assignment" | "note" | "page";
  icon: React.ReactNode;
  path: string;
}

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

const pages: SearchResult[] = [
  { id: "p1", title: "Dashboard", subtitle: "Overview", type: "page", icon: "🏠", path: "/" },
  { id: "p2", title: "Calendar", subtitle: "Schedule & Events", type: "page", icon: "📅", path: "/calendar" },
  { id: "p3", title: "Analytics", subtitle: "Grades & Performance", type: "page", icon: "📊", path: "/analytics" },
  { id: "p4", title: "AI Marker", subtitle: "Get AI Feedback", type: "page", icon: "🤖", path: "/ai-marker" },
  { id: "p5", title: "Flashcards", subtitle: "Study & Review", type: "page", icon: "🃏", path: "/flashcards" },
  { id: "p6", title: "Knowledge Graph", subtitle: "Concept Map", type: "page", icon: "🕸️", path: "/knowledge-graph" },
  { id: "p7", title: "Notes", subtitle: "Your notes", type: "page", icon: "📝", path: "/notes" },
  { id: "p8", title: "File Vault", subtitle: "Uploaded files", type: "page", icon: "📁", path: "/files" },
];

export function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { courses } = useCourses();
  const { assignments } = useAssignments();
  const { notes } = useNotes();

  const buildResults = (): SearchResult[] => {
    const courseResults: SearchResult[] = courses.map(c => ({
      id: c.id, title: c.code, subtitle: c.name,
      type: "course", icon: <BookOpen size={14} />, path: `/courses/${c.id}`,
    }));
    const assignmentResults: SearchResult[] = assignments.map(a => ({
      id: a.id, title: a.title,
      subtitle: `${a.courseCode || ""} · Due ${new Date(a.dueDate).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`,
      type: "assignment", icon: <ClipboardList size={14} />, path: `/assignments/${a.id}`,
    }));
    const noteResults: SearchResult[] = notes.map(n => ({
      id: n.id, title: n.title, subtitle: "Note",
      type: "note", icon: <StickyNote size={14} />, path: "/notes",
    }));

    const all: SearchResult[] = [...pages, ...courseResults, ...assignmentResults, ...noteResults];

    if (!query) return all.slice(0, 8);
    const q = query.toLowerCase();
    return all.filter(r =>
      r.title.toLowerCase().includes(q) || r.subtitle.toLowerCase().includes(q)
    ).slice(0, 12);
  };

  const results = buildResults();

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected(s => Math.min(s + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    if (e.key === "Enter") { if (results[selected]) { navigate(results[selected].path); onClose(); } }
    if (e.key === "Escape") onClose();
  };

  const typeColors: Record<string, string> = {
    course: "text-indigo-400 bg-indigo-400/10",
    assignment: "text-purple-400 bg-purple-400/10",
    note: "text-yellow-400 bg-yellow-400/10",
    page: "text-blue-400 bg-blue-400/10",
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -10 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-xl glass rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.06]">
              <Search size={16} className="text-white/40 flex-shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search courses, assignments, notes..."
                className="flex-1 bg-transparent text-sm text-white/90 placeholder:text-white/25 focus:outline-none"
              />
              {query && (
                <button onClick={() => setQuery("")} className="text-white/30 hover:text-white/60 transition-colors">
                  <X size={14} />
                </button>
              )}
              <kbd className="text-[10px] text-white/25 bg-white/[0.06] px-1.5 py-0.5 rounded">ESC</kbd>
            </div>

            <div className="max-h-[50vh] overflow-y-auto py-2">
              {!query && (
                <p className="px-4 py-1 text-[11px] font-medium text-white/30 uppercase tracking-wider">Quick Access</p>
              )}
              {results.map((result, i) => (
                <button
                  key={result.id}
                  onClick={() => { navigate(result.path); onClose(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors",
                    i === selected ? "bg-white/[0.07]" : "hover:bg-white/[0.04]"
                  )}
                >
                  <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0", typeColors[result.type])}>
                    {typeof result.icon === "string" ? result.icon : result.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white/90 truncate">{result.title}</p>
                    <p className="text-xs text-white/40 truncate">{result.subtitle}</p>
                  </div>
                  <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium capitalize", typeColors[result.type])}>
                    {result.type}
                  </span>
                  {i === selected && <ArrowRight size={12} className="text-white/30 flex-shrink-0" />}
                </button>
              ))}
              {query && results.length === 0 && (
                <div className="py-8 text-center text-white/30 text-sm">No results for "{query}"</div>
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-white/[0.06] flex items-center gap-4 text-[10px] text-white/25">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>Esc Close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

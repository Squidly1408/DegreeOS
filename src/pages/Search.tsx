import { useState } from "react";
import { motion } from "framer-motion";
import { Search, BookOpen, ClipboardList, StickyNote, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { useCourses } from "@/hooks/useCourses";
import { useAssignments } from "@/hooks/useAssignments";
import { useNotes } from "@/hooks/useNotes";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

export function SearchPage() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { courses } = useCourses();
  const { assignments } = useAssignments();
  const { notes } = useNotes();

  const hasQuery = query.length >= 2;
  const q = query.toLowerCase();

  const courseResults = hasQuery ? courses.filter(c =>
    c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
  ) : [];

  const assignmentResults = hasQuery ? assignments.filter(a =>
    a.title.toLowerCase().includes(q) ||
    (a.courseCode || "").toLowerCase().includes(q)
  ) : [];

  const noteResults = hasQuery ? notes.filter(n =>
    n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
  ) : [];

  const totalResults = courseResults.length + assignmentResults.length + noteResults.length;

  const suggestions = [
    "Show all assignments",
    "Find week notes",
    "Find algorithms",
    "Find assessments",
  ];

  return (
    <div className="p-6 space-y-5 max-w-[900px]">
      <motion.div {...fadeUp}>
        <h1 className="text-xl font-bold text-white/95 mb-4">Universal Search</h1>
        <div className="relative">
          <Input
            icon={<Search size={16} />}
            placeholder="Search everything — courses, assignments, notes..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="py-3 text-base"
            autoFocus
          />
          {hasQuery && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/30">
              {totalResults} results
            </div>
          )}
        </div>
      </motion.div>

      {!hasQuery && (
        <motion.div {...fadeUp} className="space-y-4">
          <div>
            <p className="text-xs font-medium text-white/40 uppercase tracking-wider mb-2">Try searching for...</p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  onClick={() => setQuery(s.split(" ").slice(-1)[0])}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07] hover:bg-white/[0.08] hover:border-white/[0.12] transition-all text-xs text-white/60 hover:text-white/80"
                >
                  <Sparkles size={11} className="text-indigo-400" />
                  {s}
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {hasQuery && (
        <motion.div {...fadeUp} className="space-y-5">
          {courseResults.length > 0 && (
            <Section title="Courses" icon={<BookOpen size={14} />} count={courseResults.length}>
              {courseResults.map(c => (
                <ResultCard
                  key={c.id}
                  icon={<BookOpen size={14} style={{ color: c.color }} />}
                  title={c.code}
                  subtitle={c.name}
                  badge="Course"
                  badgeVariant="purple"
                  onClick={() => navigate(`/courses/${c.id}`)}
                />
              ))}
            </Section>
          )}

          {assignmentResults.length > 0 && (
            <Section title="Assignments" icon={<ClipboardList size={14} />} count={assignmentResults.length}>
              {assignmentResults.map(a => (
                <ResultCard
                  key={a.id}
                  icon={<ClipboardList size={14} />}
                  title={a.title}
                  subtitle={`${a.courseCode || ""} · Due ${new Date(a.dueDate).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`}
                  badge="Assignment"
                  badgeVariant="info"
                  onClick={() => navigate(`/assignments/${a.id}`)}
                />
              ))}
            </Section>
          )}

          {noteResults.length > 0 && (
            <Section title="Notes" icon={<StickyNote size={14} />} count={noteResults.length}>
              {noteResults.map(n => (
                <ResultCard
                  key={n.id}
                  icon={<StickyNote size={14} className="text-yellow-400" />}
                  title={n.title}
                  subtitle={n.content.substring(0, 80).replace(/[#*`]/g, "") + "..."}
                  badge="Note"
                  badgeVariant="warning"
                  onClick={() => navigate("/notes")}
                />
              ))}
            </Section>
          )}

          {totalResults === 0 && (
            <Card className="text-center py-14">
              <Search size={36} className="text-white/15 mx-auto mb-3" />
              <p className="text-white/40 text-sm">No results found for "{query}"</p>
              <p className="text-white/25 text-xs mt-1">Try a different search term</p>
            </Card>
          )}
        </motion.div>
      )}
    </div>
  );
}

function Section({ title, icon, count, children }: { title: string; icon: React.ReactNode; count: number; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-white/40">{icon}</span>
        <span className="text-xs font-semibold text-white/50 uppercase tracking-wider">{title}</span>
        <span className="text-xs bg-white/[0.07] text-white/40 px-1.5 py-0.5 rounded-full">{count}</span>
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function ResultCard({ icon, title, subtitle, badge, badgeVariant, onClick }: any) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.05] hover:border-white/[0.1] transition-all text-left group"
    >
      <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center flex-shrink-0">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white/85 group-hover:text-white transition-colors truncate">{title}</p>
        <p className="text-xs text-white/40 truncate">{subtitle}</p>
      </div>
      <Badge variant={badgeVariant}>{badge}</Badge>
    </button>
  );
}

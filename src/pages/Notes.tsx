import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  StickyNote, Plus, Search, Pin, Trash2, Eye, Edit3,
  Hash, BookOpen, Clock, ChevronDown, Check, Sparkles, X
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useNotes } from "@/hooks/useNotes";
import { createNote, updateNote, deleteNote, togglePin } from "@/services/notes.service";
import { summarizeNote } from "@/services/ai.service";
import type { NoteSummary } from "@/services/ai.service";
import type { Note } from "@/types";
import toast from "react-hot-toast";
import { formatDistanceToNow } from "date-fns";

// ── Markdown renderer ──────────────────────────────────────────────────────
function renderMarkdown(text: string) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("# ")) {
      elements.push(<h1 key={i} className="text-xl font-bold text-white/95 mt-4 mb-2 first:mt-0">{line.slice(2)}</h1>);
    } else if (line.startsWith("## ")) {
      elements.push(<h2 key={i} className="text-base font-semibold text-white/80 mt-3 mb-1">{line.slice(3)}</h2>);
    } else if (line.startsWith("### ")) {
      elements.push(<h3 key={i} className="text-sm font-semibold text-white/70 mt-2 mb-1">{line.slice(4)}</h3>);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      elements.push(
        <li key={i} className="text-sm text-white/65 ml-4 list-disc leading-relaxed">
          {renderInline(line.slice(2))}
        </li>
      );
    } else if (/^\d+\. /.test(line)) {
      const num = line.match(/^(\d+)\. /)?.[1] || "1";
      elements.push(
        <li key={i} className="text-sm text-white/65 ml-4 list-decimal leading-relaxed">
          {renderInline(line.slice(num.length + 2))}
        </li>
      );
    } else if (line.startsWith("> ")) {
      elements.push(
        <blockquote key={i} className="border-l-2 border-indigo-500/50 pl-3 text-sm text-white/50 italic my-1">
          {line.slice(2)}
        </blockquote>
      );
    } else if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(
        <pre key={i} className="bg-white/[0.04] rounded-lg p-3 text-xs text-emerald-300/80 font-mono overflow-x-auto my-2 border border-white/[0.06]">
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
    } else if (line === "---" || line === "***") {
      elements.push(<hr key={i} className="border-white/10 my-3" />);
    } else if (line.trim() === "") {
      elements.push(<div key={i} className="h-2" />);
    } else {
      elements.push(<p key={i} className="text-sm text-white/65 leading-relaxed">{renderInline(line)}</p>);
    }
    i++;
  }
  return elements;
}

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={i} className="bg-white/[0.08] px-1 rounded text-[11px] text-emerald-300/80 font-mono">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="font-semibold text-white/85">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={i} className="italic text-white/60">{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

// ── Note list item ─────────────────────────────────────────────────────────
function NoteListItem({
  note, isActive, courseColor, courseCode, onSelect, onPin, onDelete
}: {
  note: Note; isActive: boolean; courseColor?: string; courseCode?: string;
  onSelect: () => void; onPin: () => void; onDelete: () => void;
}) {
  const preview = note.content.replace(/[#*`>\-]/g, "").replace(/\n+/g, " ").trim();
  const timeAgo = note.updatedAt
    ? formatDistanceToNow(new Date(note.updatedAt), { addSuffix: true })
    : "";

  return (
    <div
      onClick={onSelect}
      className={cn(
        "group relative px-3 py-3 cursor-pointer transition-all border-l-2",
        isActive
          ? "bg-indigo-500/10 border-indigo-500/60"
          : "hover:bg-white/[0.03] border-transparent hover:border-white/10"
      )}
    >
      {note.pinned && (
        <Pin size={9} className="absolute top-2 right-2 text-indigo-400/70" />
      )}
      <p className={cn("text-xs font-semibold truncate mb-0.5", isActive ? "text-white/95" : "text-white/80")}>
        {note.title || "Untitled"}
      </p>
      <p className="text-[11px] text-white/35 truncate mb-1.5 leading-snug">{preview || "Empty note"}</p>
      <div className="flex items-center gap-1.5">
        {courseCode && (
          <span
            className="text-[9px] px-1 py-0.5 rounded font-medium"
            style={{ backgroundColor: (courseColor || "#6366f1") + "25", color: courseColor || "#818cf8" }}
          >
            {courseCode}
          </span>
        )}
        <span className="text-[9px] text-white/25">{timeAgo}</span>
      </div>
      <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={e => { e.stopPropagation(); onPin(); }}
          className={cn("p-1 rounded hover:bg-white/[0.08] transition-colors", note.pinned ? "text-indigo-400" : "text-white/30")}
        >
          <Pin size={10} />
        </button>
        <button
          onClick={e => { e.stopPropagation(); onDelete(); }}
          className="p-1 rounded hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-colors"
        >
          <Trash2 size={10} />
        </button>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────
export function NotesPage() {
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [creating, setCreating] = useState(false);

  // Editor state (decoupled from DB state for auto-save)
  const [editorTitle, setEditorTitle] = useState("");
  const [editorContent, setEditorContent] = useState("");
  const [editorTags, setEditorTags] = useState("");

  // AI summary state
  const [aiSummary, setAiSummary] = useState<NoteSummary | null>(null);
  const [aiSummarizing, setAiSummarizing] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { currentUser } = useAuth();
  const { courses } = useCourses();
  const { notes } = useNotes();

  const selectedNote = notes.find(n => n.id === selectedId) || null;

  // Sync editor when selected note changes
  useEffect(() => {
    if (selectedNote) {
      setEditorTitle(selectedNote.title);
      setEditorContent(selectedNote.content);
      setEditorTags(selectedNote.tags.join(", "));
    } else {
      setEditorTitle("");
      setEditorContent("");
      setEditorTags("");
    }
    setAiSummary(null);
    setShowSummary(false);
  }, [selectedId]); // only on id change, not on every note update

  // Auto-save with debounce
  const triggerSave = useCallback((title: string, content: string, tags: string) => {
    if (!currentUser || !selectedId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      setSaving(true);
      try {
        await updateNote(currentUser.uid, selectedId, {
          title: title || "Untitled",
          content,
          tags: tags.split(",").map(t => t.trim()).filter(Boolean),
        });
        setSavedAt(new Date());
      } catch {
        // silent
      } finally {
        setSaving(false);
      }
    }, 800);
  }, [currentUser, selectedId]);

  function handleTitleChange(v: string) {
    setEditorTitle(v);
    triggerSave(v, editorContent, editorTags);
  }
  function handleContentChange(v: string) {
    setEditorContent(v);
    triggerSave(editorTitle, v, editorTags);
  }
  function handleTagsChange(v: string) {
    setEditorTags(v);
    triggerSave(editorTitle, editorContent, v);
  }

  // Filter notes
  const filtered = notes.filter(n => {
    const matchSearch = !search ||
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase());
    const matchCourse = courseFilter === "all" || n.courseId === courseFilter;
    return matchSearch && matchCourse;
  });
  const pinned = filtered.filter(n => n.pinned);
  const regular = filtered.filter(n => !n.pinned);

  async function handleCreate() {
    if (!currentUser) return;
    setCreating(true);
    try {
      const newNote = await createNote(currentUser.uid, {
        courseId: courseFilter !== "all" ? courseFilter : "",
        title: "Untitled",
        content: "",
        tags: [],
        pinned: false,
      });
      if (newNote?.id) setSelectedId(newNote.id);
      toast.success("Note created");
    } catch {
      toast.error("Failed to create note");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(note: Note) {
    if (!currentUser || !confirm("Delete this note?")) return;
    try {
      await deleteNote(currentUser.uid, note.id);
      if (selectedId === note.id) setSelectedId(null);
      toast.success("Note deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  async function handleTogglePin(note: Note) {
    if (!currentUser) return;
    try {
      await togglePin(currentUser.uid, note.id, !note.pinned);
    } catch { /* silent */ }
  }

  async function handleSummarize() {
    if (!editorContent.trim()) { toast.error("Note is empty"); return; }
    setAiSummarizing(true);
    setShowSummary(true);
    setAiSummary(null);
    try {
      const summary = await summarizeNote(editorContent, selectedCourse?.code);
      setAiSummary(summary);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Summarization failed");
      setShowSummary(false);
    } finally {
      setAiSummarizing(false);
    }
  }

  const selectedCourse = selectedNote ? courses.find(c => c.id === selectedNote.courseId) : null;

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Left panel: Note list ── */}
      <div className="w-64 flex-shrink-0 border-r border-white/[0.06] flex flex-col bg-[#080a12]">
        {/* Header */}
        <div className="px-3 pt-4 pb-2 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-sm font-bold text-white/90">Notes</h1>
            <Button size="sm" onClick={handleCreate} disabled={creating} className="h-7 px-2 text-xs">
              <Plus size={12} /> New
            </Button>
          </div>
          <Input
            icon={<Search size={12} />}
            placeholder="Search notes..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="text-xs h-8"
          />
          {/* Course filter */}
          <div className="relative mt-2">
            <select
              value={courseFilter}
              onChange={e => setCourseFilter(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-white/50 text-[11px] focus:outline-none appearance-none pr-6"
            >
              <option value="all">All Courses</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}
            </select>
            <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
          </div>
        </div>

        {/* Note list */}
        <div className="flex-1 overflow-y-auto">
          {notes.length === 0 ? (
            <div className="text-center py-10 px-4">
              <StickyNote size={28} className="text-white/10 mx-auto mb-2" />
              <p className="text-xs text-white/30 mb-3">No notes yet</p>
              <Button size="sm" onClick={handleCreate} className="text-xs">
                <Plus size={12} /> Create note
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-xs text-white/30 text-center py-8 px-4">No notes match your search</p>
          ) : (
            <>
              {pinned.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 mt-1">
                    <Pin size={9} className="text-indigo-400/70" />
                    <span className="text-[9px] font-semibold text-white/30 uppercase tracking-widest">Pinned</span>
                  </div>
                  {pinned.map(note => {
                    const course = courses.find(c => c.id === note.courseId);
                    return (
                      <NoteListItem
                        key={note.id}
                        note={note}
                        isActive={selectedId === note.id}
                        courseColor={course?.color}
                        courseCode={course?.code}
                        onSelect={() => setSelectedId(note.id)}
                        onPin={() => handleTogglePin(note)}
                        onDelete={() => handleDelete(note)}
                      />
                    );
                  })}
                </div>
              )}
              {regular.length > 0 && (
                <div>
                  {pinned.length > 0 && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 mt-1">
                      <StickyNote size={9} className="text-white/25" />
                      <span className="text-[9px] font-semibold text-white/30 uppercase tracking-widest">Notes</span>
                    </div>
                  )}
                  {regular.map(note => {
                    const course = courses.find(c => c.id === note.courseId);
                    return (
                      <NoteListItem
                        key={note.id}
                        note={note}
                        isActive={selectedId === note.id}
                        courseColor={course?.color}
                        courseCode={course?.code}
                        onSelect={() => setSelectedId(note.id)}
                        onPin={() => handleTogglePin(note)}
                        onDelete={() => handleDelete(note)}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer count */}
        <div className="px-3 py-2 border-t border-white/[0.05] flex-shrink-0">
          <p className="text-[10px] text-white/20">{notes.length} note{notes.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {/* ── Right panel: Editor ── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {!selectedNote ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <StickyNote size={48} className="text-white/[0.07] mb-4" />
            <p className="text-white/30 text-sm mb-1">Select a note to edit</p>
            <p className="text-white/15 text-xs mb-5">or create a new one</p>
            <Button size="sm" onClick={handleCreate} disabled={creating}>
              <Plus size={13} /> New Note
            </Button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Editor toolbar */}
            <div className="flex items-center justify-between px-6 py-3 border-b border-white/[0.06] flex-shrink-0">
              <div className="flex items-center gap-2">
                {selectedCourse && (
                  <span
                    className="text-xs px-2 py-0.5 rounded-full font-medium"
                    style={{ backgroundColor: selectedCourse.color + "20", color: selectedCourse.color }}
                  >
                    {selectedCourse.code}
                  </span>
                )}
                {saving && <span className="text-[10px] text-white/25">Saving…</span>}
                {!saving && savedAt && (
                  <span className="text-[10px] text-white/20 flex items-center gap-0.5">
                    <Check size={9} /> Saved
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPreview(false)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors",
                    !preview ? "bg-white/[0.08] text-white/80" : "text-white/30 hover:text-white/60"
                  )}
                >
                  <Edit3 size={11} /> Edit
                </button>
                <button
                  onClick={() => setPreview(true)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors",
                    preview ? "bg-white/[0.08] text-white/80" : "text-white/30 hover:text-white/60"
                  )}
                >
                  <Eye size={11} /> Preview
                </button>
                <div className="w-px h-4 bg-white/10 mx-1" />
                <button
                  onClick={handleSummarize}
                  disabled={aiSummarizing}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors",
                    showSummary
                      ? "bg-purple-500/15 text-purple-300 border border-purple-500/20"
                      : "text-white/40 hover:text-purple-300 hover:bg-purple-500/10"
                  )}
                  title="Summarize with AI"
                >
                  {aiSummarizing
                    ? <div className="w-3 h-3 border border-purple-400/50 border-t-purple-400 rounded-full animate-spin" />
                    : <Sparkles size={11} />
                  }
                  AI
                </button>
                <div className="w-px h-4 bg-white/10 mx-1" />
                <button
                  onClick={() => handleTogglePin(selectedNote)}
                  className={cn(
                    "p-1.5 rounded-lg transition-colors",
                    selectedNote.pinned ? "text-indigo-400 bg-indigo-500/10" : "text-white/30 hover:text-white/70 hover:bg-white/[0.05]"
                  )}
                >
                  <Pin size={13} />
                </button>
                <button
                  onClick={() => handleDelete(selectedNote)}
                  className="p-1.5 rounded-lg text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            {/* AI Summary panel */}
            <AnimatePresence>
              {showSummary && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden flex-shrink-0"
                >
                  <div className="mx-6 my-2 rounded-xl bg-purple-500/10 border border-purple-500/20 p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <Sparkles size={12} className="text-purple-400" />
                        <span className="text-xs font-semibold text-purple-300">AI Summary</span>
                      </div>
                      <button
                        onClick={() => setShowSummary(false)}
                        className="text-white/30 hover:text-white/60 transition-colors"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    {aiSummarizing && (
                      <div className="flex items-center gap-2 py-2">
                        <div className="w-3 h-3 border border-purple-400/50 border-t-purple-400 rounded-full animate-spin" />
                        <p className="text-xs text-white/40">Summarizing…</p>
                      </div>
                    )}
                    {aiSummary && !aiSummarizing && (
                      <>
                        <p className="text-xs font-medium text-white/75 mb-2 leading-relaxed">{aiSummary.headline}</p>
                        <ul className="space-y-1 mb-2">
                          {aiSummary.bullets.map((b, i) => (
                            <li key={i} className="text-xs text-white/55 flex items-start gap-1.5">
                              <span className="text-purple-400 mt-0.5 flex-shrink-0">•</span>
                              {b}
                            </li>
                          ))}
                        </ul>
                        {aiSummary.keyTerms?.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-2 border-t border-white/[0.06]">
                            {aiSummary.keyTerms.map(t => (
                              <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300/80 border border-purple-500/20">
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Title */}
            <div className="px-6 pt-5 pb-1 flex-shrink-0">
              <input
                className="w-full bg-transparent text-2xl font-bold text-white/95 placeholder:text-white/15 focus:outline-none"
                placeholder="Untitled"
                value={editorTitle}
                onChange={e => handleTitleChange(e.target.value)}
              />
            </div>

            {/* Tags */}
            <div className="px-6 pb-3 flex-shrink-0 flex items-center gap-2 flex-wrap">
              <Hash size={11} className="text-white/20" />
              <input
                className="bg-transparent text-xs text-white/35 placeholder:text-white/15 focus:outline-none min-w-0 flex-1"
                placeholder="Add tags (comma separated)…"
                value={editorTags}
                onChange={e => handleTagsChange(e.target.value)}
              />
            </div>

            <div className="h-px bg-white/[0.05] mx-6 flex-shrink-0" />

            {/* Content area */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <AnimatePresence mode="wait">
                {preview ? (
                  <motion.div
                    key="preview"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="max-w-2xl space-y-0.5"
                  >
                    {editorContent.trim()
                      ? renderMarkdown(editorContent)
                      : <p className="text-sm text-white/20 italic">Nothing to preview yet. Switch to Edit and start writing.</p>
                    }
                  </motion.div>
                ) : (
                  <motion.textarea
                    key="editor"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="w-full h-full min-h-[400px] bg-transparent text-sm text-white/70 placeholder:text-white/15 focus:outline-none resize-none font-mono leading-relaxed"
                    placeholder={`# Note Title\n\nStart writing here...\n\nMarkdown is supported:\n- **bold** and *italic*\n- \`inline code\`\n- # H1, ## H2 headings\n- - bullet lists\n- > blockquotes\n- \`\`\` code blocks \`\`\``}
                    value={editorContent}
                    onChange={e => handleContentChange(e.target.value)}
                    spellCheck={false}
                  />
                )}
              </AnimatePresence>
            </div>

            {/* Bottom meta bar */}
            <div className="px-6 py-2 border-t border-white/[0.05] flex items-center gap-4 flex-shrink-0">
              <span className="text-[10px] text-white/20 flex items-center gap-1">
                <Clock size={9} />
                {selectedNote.updatedAt
                  ? `Edited ${formatDistanceToNow(new Date(selectedNote.updatedAt), { addSuffix: true })}`
                  : ""}
              </span>
              <span className="text-[10px] text-white/20">
                {editorContent.split(/\s+/).filter(Boolean).length} words
              </span>
              <span className="text-[10px] text-white/20">
                {editorContent.length} chars
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

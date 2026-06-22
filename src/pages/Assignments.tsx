import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ClipboardList, Plus, Search, ChevronRight, ArrowLeft,
  CheckCircle2, Circle, BrainCircuit, Calendar, Percent,
  Target, TrendingUp, Check, X, Trash2, Edit2
} from "lucide-react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";
import { getDaysUntil, getUrgencyColor, formatDate } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useAssignments } from "@/hooks/useAssignments";
import {
  createAssignment, updateAssignment, deleteAssignment, toggleChecklistItem
} from "@/services/assignments.service";
import type { Assignment, ChecklistItem } from "@/types";
import toast from "react-hot-toast";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3 } };

const statusColors = {
  not_started: "default" as const,
  in_progress: "info" as const,
  submitted: "success" as const,
  graded: "purple" as const,
};

function NewAssignmentForm({ onSubmit, loading }: { onSubmit: (d: Partial<Assignment>) => void; loading: boolean }) {
  const { courses } = useCourses();
  const [form, setForm] = useState({
    courseId: "",
    title: "",
    description: "",
    dueDate: "",
    weighting: 20,
    maxMark: 100,
    type: "report" as Assignment["type"],
    status: "not_started" as Assignment["status"],
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.courseId || !form.title || !form.dueDate) return;
    const course = courses.find(c => c.id === form.courseId);
    onSubmit({
      ...form,
      courseName: course?.name || "",
      courseCode: course?.code || "",
      courseColor: course?.color || "#6366f1",
      checklist: [],
      rubric: [],
      files: [],
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="text-xs text-white/50 mb-1 block">Course *</label>
        <select
          className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none focus:border-indigo-500/50"
          value={form.courseId}
          onChange={e => setForm(p => ({ ...p, courseId: e.target.value }))}
          required
        >
          <option value="">Select a course...</option>
          {courses.map(c => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
        </select>
      </div>
      <div>
        <label className="text-xs text-white/50 mb-1 block">Title *</label>
        <Input placeholder="Assignment title" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} required />
      </div>
      <div>
        <label className="text-xs text-white/50 mb-1 block">Description</label>
        <textarea
          className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm placeholder:text-white/25 focus:outline-none focus:border-indigo-500/50 resize-none"
          rows={2}
          placeholder="What is this assignment about?"
          value={form.description}
          onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-white/50 mb-1 block">Due Date *</label>
          <Input type="datetime-local" value={form.dueDate} onChange={e => setForm(p => ({ ...p, dueDate: e.target.value }))} required />
        </div>
        <div>
          <label className="text-xs text-white/50 mb-1 block">Weighting (%)</label>
          <Input type="number" placeholder="20" value={form.weighting} onChange={e => setForm(p => ({ ...p, weighting: +e.target.value }))} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-white/50 mb-1 block">Type</label>
          <select
            className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none focus:border-indigo-500/50"
            value={form.type}
            onChange={e => setForm(p => ({ ...p, type: e.target.value as Assignment["type"] }))}
          >
            {["essay", "report", "code", "presentation", "exam", "quiz", "lab", "other"].map(t => (
              <option key={t} value={t} className="capitalize">{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-white/50 mb-1 block">Max Mark</label>
          <Input type="number" placeholder="100" value={form.maxMark} onChange={e => setForm(p => ({ ...p, maxMark: +e.target.value }))} />
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Adding..." : "Add Assignment"}
      </Button>
    </form>
  );
}

const STATUS_NEXT: Record<Assignment["status"], Assignment["status"] | null> = {
  not_started: "in_progress",
  in_progress: "submitted",
  submitted: "graded",
  graded: null,
};
const STATUS_NEXT_LABEL: Record<string, string> = {
  not_started: "Start",
  in_progress: "Submit",
  submitted: "Mark Graded",
};

export function AssignmentsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quickUpdating, setQuickUpdating] = useState<string | null>(null);
  const { currentUser } = useAuth();
  const { assignments } = useAssignments();

  const tabs = [
    { id: "all", label: "All", count: assignments.length },
    { id: "not_started", label: "Not Started" },
    { id: "in_progress", label: "In Progress" },
    { id: "submitted", label: "Submitted" },
  ];

  // Sort by urgency: overdue first, then by days remaining ASC, then submitted/graded last
  const sorted = [...assignments].sort((a, b) => {
    const done = (s: Assignment["status"]) => s === "submitted" || s === "graded";
    if (done(a.status) && !done(b.status)) return 1;
    if (!done(a.status) && done(b.status)) return -1;
    return getDaysUntil(a.dueDate) - getDaysUntil(b.dueDate);
  });

  const filtered = sorted.filter(a => {
    const matchSearch = a.title.toLowerCase().includes(search.toLowerCase()) || a.courseCode.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "all" || a.status === filter;
    return matchSearch && matchFilter;
  });

  const overdue = assignments.filter(a => getDaysUntil(a.dueDate) < 0 && a.status !== "submitted" && a.status !== "graded").length;
  const dueThisWeek = assignments.filter(a => { const d = getDaysUntil(a.dueDate); return d >= 0 && d <= 7 && a.status !== "submitted" && a.status !== "graded"; }).length;
  const pending = assignments.filter(a => a.status !== "submitted" && a.status !== "graded").length;

  async function handleCreate(data: Partial<Assignment>) {
    if (!currentUser) return;
    setSaving(true);
    try {
      await createAssignment(currentUser.uid, data as Omit<Assignment, "id">);
      toast.success("Assignment added!");
      setAddOpen(false);
    } catch {
      toast.error("Failed to add assignment");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickAdvance(e: React.MouseEvent, a: Assignment) {
    e.stopPropagation();
    if (!currentUser) return;
    const next = STATUS_NEXT[a.status];
    if (!next) return;
    setQuickUpdating(a.id);
    try {
      await updateAssignment(currentUser.uid, a.id, { status: next });
      toast.success(`Marked as ${next.replace("_", " ")}`);
    } catch {
      toast.error("Failed to update");
    } finally {
      setQuickUpdating(null);
    }
  }

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">Assignments</h1>
          <p className="text-sm text-white/40 mt-0.5">{pending} pending</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus size={14} /> New Assignment</Button>
      </motion.div>

      {/* Stats row */}
      {(overdue > 0 || dueThisWeek > 0) && (
        <motion.div {...fadeUp} className="flex items-center gap-3 flex-wrap">
          {overdue > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20">
              <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
              <span className="text-xs text-red-400 font-medium">{overdue} overdue</span>
            </div>
          )}
          {dueThisWeek > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20">
              <div className="w-1.5 h-1.5 rounded-full bg-orange-400" />
              <span className="text-xs text-orange-400 font-medium">{dueThisWeek} due this week</span>
            </div>
          )}
        </motion.div>
      )}

      <motion.div {...fadeUp} className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <Input icon={<Search size={14} />} placeholder="Search assignments..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Tabs tabs={tabs} activeTab={filter} onChange={setFilter} />
      </motion.div>

      {filtered.length === 0 ? (
        <motion.div {...fadeUp} className="text-center py-16">
          <ClipboardList size={40} className="text-white/10 mx-auto mb-3" />
          <p className="text-white/40 mb-4">{search || filter !== "all" ? "No assignments found" : "No assignments yet"}</p>
          {!search && filter === "all" && <Button onClick={() => setAddOpen(true)}><Plus size={14} /> Add Assignment</Button>}
        </motion.div>
      ) : (
        <motion.div initial="initial" animate="animate" variants={{ animate: { transition: { staggerChildren: 0.05 } } }} className="space-y-2">
          {filtered.map(a => {
            const days = getDaysUntil(a.dueDate);
            const isOverdue = days < 0 && a.status !== "submitted" && a.status !== "graded";
            const nextStatus = STATUS_NEXT[a.status];

            return (
              <motion.div key={a.id} variants={fadeUp}>
                <Card hover onClick={() => navigate(`/assignments/${a.id}`)}>
                  <div className="flex items-center gap-3 group">
                    <div className="w-1 h-12 rounded-full flex-shrink-0" style={{ backgroundColor: a.courseColor }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-white/90 truncate">{a.title}</p>
                        {isOverdue && <span className="text-xs text-red-400 flex-shrink-0 font-medium">Overdue</span>}
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-white/40">{a.courseCode}</span>
                        <span className="text-xs text-white/30">·</span>
                        <span className="text-xs text-white/40">{a.weighting}% weighting</span>
                        {a.healthScore !== undefined && (
                          <>
                            <span className="text-xs text-white/30">·</span>
                            <span className={cn("text-xs font-medium", a.healthScore >= 70 ? "text-emerald-400" : a.healthScore >= 40 ? "text-yellow-400" : "text-red-400")}>
                              {a.healthScore}% health
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={cn("text-xs font-semibold", getUrgencyColor(days))}>
                        {a.status === "submitted" || a.status === "graded"
                          ? (a.mark !== undefined ? `${a.mark}/${a.maxMark}` : "Submitted")
                          : days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Today" : `${days}d`}
                      </p>
                      <p className="text-[10px] text-white/30">{formatDate(a.dueDate)}</p>
                    </div>
                    {/* Quick-advance status button — visible on hover */}
                    {nextStatus && (
                      <button
                        onClick={e => handleQuickAdvance(e, a)}
                        disabled={quickUpdating === a.id}
                        className="opacity-0 group-hover:opacity-100 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 text-xs font-medium transition-all hover:bg-indigo-500/25 flex-shrink-0 whitespace-nowrap"
                      >
                        {quickUpdating === a.id
                          ? <div className="w-3 h-3 border border-indigo-400/50 border-t-indigo-400 rounded-full animate-spin" />
                          : <Check size={11} />
                        }
                        {STATUS_NEXT_LABEL[a.status]}
                      </button>
                    )}
                    <Badge variant={statusColors[a.status]} className="capitalize flex-shrink-0">
                      {a.status.replace("_", " ")}
                    </Badge>
                    <ChevronRight size={14} className="text-white/20 flex-shrink-0" />
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="New Assignment" size="md">
        <NewAssignmentForm onSubmit={handleCreate} loading={saving} />
      </Modal>
    </div>
  );
}

export function AssignmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { assignments } = useAssignments();
  const [activeTab, setActiveTab] = useState("overview");
  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);

  const assignment = assignments.find(a => a.id === id);

  if (!assignment) {
    return (
      <div className="p-6 text-center py-20">
        <p className="text-white/40">Assignment not found.</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => navigate("/assignments")}>
          Back to Assignments
        </Button>
      </div>
    );
  }

  const days = getDaysUntil(assignment.dueDate);
  const checklistCompletion = assignment.checklist.length > 0
    ? Math.round((assignment.checklist.filter(i => i.completed).length / assignment.checklist.length) * 100)
    : 0;

  async function handleToggleChecklist(itemId: string) {
    if (!currentUser) return;
    try {
      await toggleChecklistItem(currentUser.uid, assignment!.id, assignment!.checklist, itemId);
    } catch {
      toast.error("Failed to update checklist");
    }
  }

  async function handleAddChecklistItem() {
    if (!currentUser || !newChecklistItem.trim()) return;
    const newItem: ChecklistItem = { id: `c${Date.now()}`, label: newChecklistItem.trim(), completed: false };
    try {
      await updateAssignment(currentUser.uid, assignment!.id, {
        checklist: [...assignment!.checklist, newItem],
      });
      setNewChecklistItem("");
    } catch {
      toast.error("Failed to add item");
    }
  }

  async function handleStatusChange(status: Assignment["status"]) {
    if (!currentUser) return;
    setStatusSaving(true);
    try {
      await updateAssignment(currentUser.uid, assignment!.id, { status });
      toast.success(`Marked as ${status.replace("_", " ")}`);
    } catch {
      toast.error("Failed to update status");
    } finally {
      setStatusSaving(false);
    }
  }

  async function handleDelete() {
    if (!currentUser || !confirm("Delete this assignment?")) return;
    try {
      await deleteAssignment(currentUser.uid, assignment!.id);
      toast.success("Assignment deleted");
      navigate("/assignments");
    } catch {
      toast.error("Failed to delete");
    }
  }

  const radarData = assignment.rubric?.map(r => ({
    criterion: r.name.split(" ")[0],
    predicted: r.mark !== undefined ? Math.round((r.mark / r.maxMark) * 100) : 0,
    max: 100,
  })) || [];

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "checklist", label: `Checklist (${assignment.checklist.filter(i => i.completed).length}/${assignment.checklist.length})` },
    { id: "rubric", label: "Rubric" },
    { id: "feedback", label: "Feedback" },
  ];

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <motion.div {...fadeUp} className="flex items-center gap-3">
        <button onClick={() => navigate("/assignments")} className="p-2 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white/80 transition-colors">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: assignment.courseColor }} />
            <span className="text-xs text-white/40">{assignment.courseCode}</span>
          </div>
          <h1 className="text-xl font-bold text-white/95 truncate">{assignment.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white/70 text-xs focus:outline-none"
            value={assignment.status}
            onChange={e => handleStatusChange(e.target.value as Assignment["status"])}
            disabled={statusSaving}
          >
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="submitted">Submitted</option>
            <option value="graded">Graded</option>
          </select>
          <button onClick={handleDelete} className="p-2 rounded-lg hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-colors">
            <Trash2 size={15} />
          </button>
        </div>
      </motion.div>

      {/* Stats */}
      <motion.div {...fadeUp} className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          { label: "Days Left", value: days < 0 ? `${Math.abs(days)}d ago` : `${days}d`, color: getUrgencyColor(days) },
          { label: "Weighting", value: `${assignment.weighting}%`, color: "text-indigo-400" },
          { label: "Checklist", value: `${checklistCompletion}%`, color: "text-emerald-400" },
          { label: "Mark", value: assignment.mark !== undefined ? `${assignment.mark}/${assignment.maxMark}` : "—", color: "text-purple-400" },
        ].map((stat, i) => (
          <Card key={i} className="text-center p-3">
            <p className={`text-lg font-bold ${stat.color}`}>{stat.value}</p>
            <p className="text-xs text-white/40 mt-0.5">{stat.label}</p>
          </Card>
        ))}
      </motion.div>

      {/* Tabs */}
      <motion.div {...fadeUp}>
        <div className="flex gap-1 p-1 bg-white/[0.03] rounded-xl w-fit mb-4 flex-wrap">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition-all", activeTab === t.id ? "bg-white/[0.08] text-white" : "text-white/50 hover:text-white/80")}>
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle>Details</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-white/60">{assignment.description || "No description."}</p>
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-xs text-white/40">Due Date</p><p className="text-sm text-white/80">{formatDate(assignment.dueDate)}</p></div>
                  <div><p className="text-xs text-white/40">Type</p><p className="text-sm text-white/80 capitalize">{assignment.type}</p></div>
                  <div><p className="text-xs text-white/40">Max Mark</p><p className="text-sm text-white/80">{assignment.maxMark}</p></div>
                  <div><p className="text-xs text-white/40">Status</p><Badge variant={statusColors[assignment.status]} className="capitalize">{assignment.status.replace("_", " ")}</Badge></div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Checklist Progress</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-white/60">{assignment.checklist.filter(i => i.completed).length}/{assignment.checklist.length} completed</span>
                  <span className="text-sm font-bold text-indigo-400">{checklistCompletion}%</span>
                </div>
                <Progress value={checklistCompletion} />
                <div className="mt-3 space-y-1.5">
                  {assignment.checklist.slice(0, 4).map(item => (
                    <div key={item.id} className="flex items-center gap-2 text-xs">
                      {item.completed ? <CheckCircle2 size={13} className="text-emerald-400" /> : <Circle size={13} className="text-white/20" />}
                      <span className={item.completed ? "text-white/40 line-through" : "text-white/60"}>{item.label}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "checklist" && (
          <Card>
            <CardHeader><CardTitle>Checklist</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2 mb-4">
                {assignment.checklist.length === 0 ? (
                  <p className="text-sm text-white/40 text-center py-4">No checklist items yet</p>
                ) : assignment.checklist.map(item => (
                  <div
                    key={item.id}
                    onClick={() => handleToggleChecklist(item.id)}
                    className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.04] cursor-pointer transition-colors group"
                  >
                    <div className={cn("w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all", item.completed ? "bg-emerald-500 border-emerald-500" : "border-white/20 group-hover:border-white/40")}>
                      {item.completed && <Check size={11} className="text-white" />}
                    </div>
                    <span className={cn("text-sm flex-1", item.completed ? "text-white/30 line-through" : "text-white/70")}>{item.label}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
                <Input
                  placeholder="Add checklist item..."
                  value={newChecklistItem}
                  onChange={e => setNewChecklistItem(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleAddChecklistItem()}
                  className="flex-1"
                />
                <Button size="sm" onClick={handleAddChecklistItem} disabled={!newChecklistItem.trim()}>
                  <Plus size={13} /> Add
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === "rubric" && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {assignment.rubric && assignment.rubric.length > 0 && (
              <Card>
                <CardHeader><CardTitle>Rubric Radar</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="rgba(255,255,255,0.08)" />
                      <PolarAngleAxis dataKey="criterion" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} />
                      <Radar name="Score" dataKey="predicted" stroke="#6366f1" fill="#6366f1" fillOpacity={0.25} />
                      <Tooltip contentStyle={{ background: "#111320", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", fontSize: "11px" }} />
                    </RadarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
            <Card>
              <CardHeader><CardTitle>Criteria</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {!assignment.rubric || assignment.rubric.length === 0 ? (
                  <p className="text-sm text-white/40 text-center py-4">No rubric criteria added</p>
                ) : assignment.rubric.map(r => (
                  <div key={r.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-white/70">{r.name}</span>
                      <span className="text-white/50">
                        {r.mark !== undefined ? `${r.mark}/` : ""}{r.maxMark}
                      </span>
                    </div>
                    <Progress value={r.mark !== undefined ? (r.mark / r.maxMark) * 100 : 0} className="h-1.5" />
                    {r.description && <p className="text-[10px] text-white/30 mt-1">{r.description}</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "feedback" && (
          <Card>
            <CardHeader><CardTitle>Feedback</CardTitle></CardHeader>
            <CardContent>
              {assignment.feedback ? (
                <p className="text-sm text-white/60 leading-relaxed">{assignment.feedback}</p>
              ) : (
                <div className="text-center py-8">
                  <p className="text-sm text-white/40">No feedback yet</p>
                  <p className="text-xs text-white/25 mt-1">Submit your assignment to receive feedback</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </motion.div>
    </div>
  );
}

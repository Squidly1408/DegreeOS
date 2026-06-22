import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  BookOpen, Plus, Search, ChevronRight, ClipboardList,
  ArrowLeft, Users, Award, Trash2, Edit2, X
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { formatGrade, getDaysUntil, getUrgencyColor } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useAssignments } from "@/hooks/useAssignments";
import { useNotes } from "@/hooks/useNotes";
import { createCourse, updateCourse, deleteCourse } from "@/services/courses.service";
import toast from "react-hot-toast";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

const COURSE_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#14b8a6", "#f59e0b", "#3b82f6", "#10b981", "#f97316",
];

interface CourseFormData {
  code: string;
  name: string;
  lecturer: string;
  description: string;
  credits: number;
  color: string;
  semester: string;
  progress: number;
  currentMark?: number;
}

function CourseForm({ initial, onSubmit, loading }: {
  initial?: Partial<CourseFormData>;
  onSubmit: (d: CourseFormData) => void;
  loading: boolean;
}) {
  const [form, setForm] = useState<CourseFormData>({
    code: initial?.code || "",
    name: initial?.name || "",
    lecturer: initial?.lecturer || "",
    description: initial?.description || "",
    credits: initial?.credits || 10,
    color: initial?.color || COURSE_COLORS[0],
    semester: initial?.semester || "S1 2025",
    progress: initial?.progress || 0,
    currentMark: initial?.currentMark,
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.code || !form.name) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-white/50 mb-1 block">Course Code *</label>
          <Input placeholder="COMP1010" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} required />
        </div>
        <div>
          <label className="text-xs text-white/50 mb-1 block">Credits</label>
          <Input type="number" placeholder="10" value={form.credits} onChange={e => setForm(p => ({ ...p, credits: +e.target.value }))} />
        </div>
      </div>
      <div>
        <label className="text-xs text-white/50 mb-1 block">Course Name *</label>
        <Input placeholder="Introduction to Algorithms" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
      </div>
      <div>
        <label className="text-xs text-white/50 mb-1 block">Lecturer</label>
        <Input placeholder="Prof. Sarah Mitchell" value={form.lecturer} onChange={e => setForm(p => ({ ...p, lecturer: e.target.value }))} />
      </div>
      <div>
        <label className="text-xs text-white/50 mb-1 block">Description</label>
        <textarea
          className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm placeholder:text-white/25 focus:outline-none focus:border-indigo-500/50 resize-none"
          rows={2}
          placeholder="Course description..."
          value={form.description}
          onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-white/50 mb-1 block">Current Mark (%)</label>
          <Input type="number" placeholder="75" value={form.currentMark || ""} onChange={e => setForm(p => ({ ...p, currentMark: e.target.value ? +e.target.value : undefined }))} />
        </div>
        <div>
          <label className="text-xs text-white/50 mb-1 block">Progress (%)</label>
          <Input type="number" placeholder="0" value={form.progress} onChange={e => setForm(p => ({ ...p, progress: +e.target.value }))} />
        </div>
      </div>
      <div>
        <label className="text-xs text-white/50 mb-2 block">Color</label>
        <div className="flex gap-2 flex-wrap">
          {COURSE_COLORS.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => setForm(p => ({ ...p, color: c }))}
              className={cn("w-6 h-6 rounded-full transition-all", form.color === c ? "scale-125 ring-2 ring-white/40" : "")}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Saving..." : (initial?.code ? "Update Course" : "Add Course")}
      </Button>
    </form>
  );
}

export function CoursesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const { currentUser } = useAuth();
  const { courses } = useCourses();
  const { assignments } = useAssignments();

  const filtered = courses.filter(c =>
    c.code.toLowerCase().includes(search.toLowerCase()) ||
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  async function handleCreate(data: CourseFormData) {
    if (!currentUser) return;
    setSaving(true);
    try {
      await createCourse(currentUser.uid, data);
      toast.success("Course added!");
      setAddOpen(false);
    } catch {
      toast.error("Failed to add course");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 space-y-5 max-w-[1600px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">Courses</h1>
          <p className="text-sm text-white/40 mt-0.5">{courses.length} active courses this semester</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus size={14} /> Add Course</Button>
      </motion.div>

      <motion.div {...fadeUp} className="max-w-xs">
        <Input icon={<Search size={14} />} placeholder="Search courses..." value={search} onChange={e => setSearch(e.target.value)} />
      </motion.div>

      {filtered.length === 0 ? (
        <motion.div {...fadeUp} className="text-center py-16">
          <BookOpen size={40} className="text-white/10 mx-auto mb-3" />
          <p className="text-white/40 mb-4">{search ? "No courses found" : "No courses yet"}</p>
          {!search && <Button onClick={() => setAddOpen(true)}><Plus size={14} /> Add Your First Course</Button>}
        </motion.div>
      ) : (
        <motion.div initial="initial" animate="animate" variants={{ animate: { transition: { staggerChildren: 0.06 } } }} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(course => {
            const courseAssignments = assignments.filter(a => a.courseId === course.id);
            const gradeInfo = course.currentMark ? formatGrade(course.currentMark) : null;

            return (
              <motion.div key={course.id} variants={fadeUp}>
                <Card hover onClick={() => navigate(`/courses/${course.id}`)} className="group h-full">
                  <div className="h-1 -mx-4 -mt-4 mb-4 rounded-t-xl" style={{ backgroundColor: course.color + "80" }} />
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: course.color }} />
                        <span className="text-xs font-bold text-white/50 uppercase tracking-wider">{course.code}</span>
                      </div>
                      <h3 className="text-base font-semibold text-white/90 group-hover:text-white transition-colors leading-snug">{course.name}</h3>
                    </div>
                    {gradeInfo && (
                      <span className={cn("text-lg font-bold flex-shrink-0 ml-2", gradeInfo.color)}>
                        {gradeInfo.label}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/40 mb-4 line-clamp-2">{course.description}</p>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-white/50">
                      <span>Progress</span>
                      <span>{course.progress}%</span>
                    </div>
                    <Progress value={course.progress} />
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {[
                        { icon: <Users size={12} />, label: course.lecturer?.split(" ").pop() || "—" },
                        { icon: <BookOpen size={12} />, label: `${course.credits} credits` },
                        { icon: <ClipboardList size={12} />, label: `${courseAssignments.length} tasks` },
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-1.5 text-[10px] text-white/35">
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/[0.06]">
                    <Badge variant="default">{course.credits} credits</Badge>
                    <span className="text-xs text-indigo-400 group-hover:text-indigo-300 transition-colors flex items-center gap-1">
                      Open <ChevronRight size={12} />
                    </span>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Course" size="md">
        <CourseForm onSubmit={handleCreate} loading={saving} />
      </Modal>
    </div>
  );
}

export function CourseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { courses } = useCourses();
  const { assignments } = useAssignments(id);
  const { notes } = useNotes(id);
  const [activeTab, setActiveTab] = useState("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const course = courses.find(c => c.id === id);

  if (!course) {
    return (
      <div className="p-6 text-center py-20">
        <p className="text-white/40">Course not found.</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => navigate("/courses")}>
          Back to Courses
        </Button>
      </div>
    );
  }

  async function handleUpdate(data: CourseFormData) {
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateCourse(currentUser.uid, course!.id, data);
      toast.success("Course updated");
      setEditOpen(false);
    } catch {
      toast.error("Failed to update course");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!currentUser || !confirm("Delete this course?")) return;
    try {
      await deleteCourse(currentUser.uid, course!.id);
      toast.success("Course deleted");
      navigate("/courses");
    } catch {
      toast.error("Failed to delete");
    }
  }

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "assignments", label: `Assignments (${assignments.length})` },
    { id: "notes", label: `Notes (${notes.length})` },
  ];

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <motion.div {...fadeUp} className="flex items-center gap-3">
        <button onClick={() => navigate("/courses")} className="p-2 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white/80 transition-colors">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: course.color }} />
            <span className="text-xs font-bold text-white/50 uppercase tracking-wider">{course.code}</span>
          </div>
          <h1 className="text-xl font-bold text-white/95">{course.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}><Edit2 size={13} /> Edit</Button>
          <button onClick={handleDelete} className="p-2 rounded-lg hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-colors">
            <Trash2 size={15} />
          </button>
        </div>
      </motion.div>

      {/* Stats bar */}
      <motion.div {...fadeUp} className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          { label: "Current Mark", value: course.currentMark !== undefined ? `${course.currentMark}%` : "—", color: "text-indigo-400" },
          { label: "Progress", value: `${course.progress}%`, color: "text-emerald-400" },
          { label: "Credits", value: `${course.credits}`, color: "text-purple-400" },
          { label: "Assignments", value: `${assignments.length}`, color: "text-orange-400" },
        ].map((stat, i) => (
          <Card key={i} className="p-3 text-center">
            <p className={`text-lg font-bold ${stat.color}`}>{stat.value}</p>
            <p className="text-xs text-white/40 mt-0.5">{stat.label}</p>
          </Card>
        ))}
      </motion.div>

      {/* Tabs */}
      <motion.div {...fadeUp}>
        <div className="flex gap-1 p-1 bg-white/[0.03] rounded-xl w-fit mb-4">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition-all", activeTab === t.id ? "bg-white/[0.08] text-white" : "text-white/50 hover:text-white/80")}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle>About</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-white/60">{course.description || "No description."}</p>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <p className="text-xs text-white/40">Lecturer</p>
                    <p className="text-sm text-white/80 mt-0.5">{course.lecturer || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-white/40">Semester</p>
                    <p className="text-sm text-white/80 mt-0.5">{course.semester}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
              <CardContent>
                <Progress value={course.progress} className="h-2" />
                <p className="text-xs text-white/40 mt-2">{course.progress}% through course content</p>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "assignments" && (
          <div className="space-y-2">
            {assignments.length === 0 ? (
              <Card className="text-center py-10">
                <p className="text-sm text-white/40">No assignments for this course</p>
                <Button size="sm" className="mt-3" onClick={() => navigate("/assignments")}><Plus size={13} /> Add Assignment</Button>
              </Card>
            ) : assignments.map(a => {
              const days = getDaysUntil(a.dueDate);
              return (
                <Card key={a.id} hover onClick={() => navigate(`/assignments/${a.id}`)}>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white/85">{a.title}</p>
                      <p className="text-xs text-white/40">{a.type} · {a.weighting}% weighting</p>
                    </div>
                    <div className="text-right">
                      <p className={cn("text-xs font-semibold", getUrgencyColor(days))}>
                        {days < 0 ? `${Math.abs(days)}d ago` : `${days}d`}
                      </p>
                    </div>
                    <Badge variant={a.status === "submitted" ? "success" : a.status === "in_progress" ? "info" : "default"} className="capitalize">
                      {a.status.replace("_", " ")}
                    </Badge>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {activeTab === "notes" && (
          <div className="space-y-2">
            {notes.length === 0 ? (
              <Card className="text-center py-10">
                <p className="text-sm text-white/40">No notes for this course</p>
                <Button size="sm" className="mt-3" onClick={() => navigate("/notes")}><Plus size={13} /> Add Note</Button>
              </Card>
            ) : notes.map(n => (
              <Card key={n.id} hover onClick={() => navigate("/notes")}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-white/85">{n.title}</p>
                    <p className="text-xs text-white/40 mt-0.5 line-clamp-1">{n.content.replace(/[#*\n]/g, " ").slice(0, 80)}</p>
                  </div>
                  {n.pinned && <Badge variant="purple">Pinned</Badge>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </motion.div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Course" size="md">
        <CourseForm initial={course} onSubmit={handleUpdate} loading={saving} />
      </Modal>
    </div>
  );
}

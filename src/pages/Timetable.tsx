import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, MapPin, User, Trash2, Edit3, X, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useTimetable } from "@/hooks/useTimetable";
import { createSlot, updateSlot, deleteSlot } from "@/services/timetable.service";
import type { TimetableSlot, ClassType } from "@/types";
import toast from "react-hot-toast";

// ── Constants ──────────────────────────────────────────────────────────────
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const START_HOUR = 8;
const END_HOUR = 20;
const SLOT_HEIGHT = 56; // px per hour
const TOTAL_HEIGHT = (END_HOUR - START_HOUR) * SLOT_HEIGHT;

const CLASS_TYPES: { value: ClassType; label: string }[] = [
  { value: "lecture", label: "Lecture" },
  { value: "tutorial", label: "Tutorial" },
  { value: "lab", label: "Lab" },
  { value: "workshop", label: "Workshop" },
  { value: "seminar", label: "Seminar" },
  { value: "other", label: "Other" },
];

const TYPE_STYLES: Record<ClassType, string> = {
  lecture: "border-indigo-500/40 bg-indigo-500/15",
  tutorial: "border-emerald-500/40 bg-emerald-500/15",
  lab: "border-orange-500/40 bg-orange-500/15",
  workshop: "border-purple-500/40 bg-purple-500/15",
  seminar: "border-cyan-500/40 bg-cyan-500/15",
  other: "border-white/20 bg-white/[0.06]",
};

const TYPE_LABEL_COLORS: Record<ClassType, string> = {
  lecture: "text-indigo-300",
  tutorial: "text-emerald-300",
  lab: "text-orange-300",
  workshop: "text-purple-300",
  seminar: "text-cyan-300",
  other: "text-white/50",
};

// ── Helpers ────────────────────────────────────────────────────────────────
function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function minutesToPx(minutes: number): number {
  return ((minutes - START_HOUR * 60) / 60) * SLOT_HEIGHT;
}

function durationPx(start: string, end: string): number {
  return ((timeToMinutes(end) - timeToMinutes(start)) / 60) * SLOT_HEIGHT;
}

// ── Slot form state ────────────────────────────────────────────────────────
interface SlotForm {
  courseId: string;
  type: ClassType;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  location: string;
  instructor: string;
  notes: string;
}

const EMPTY_FORM: SlotForm = {
  courseId: "",
  type: "lecture",
  dayOfWeek: 0,
  startTime: "09:00",
  endTime: "10:00",
  location: "",
  instructor: "",
  notes: "",
};

// ── Slot block ─────────────────────────────────────────────────────────────
function SlotBlock({
  slot, courseColor, courseName, courseCode, onEdit, onDelete
}: {
  slot: TimetableSlot; courseColor?: string; courseName?: string; courseCode?: string;
  onEdit: () => void; onDelete: () => void;
}) {
  const top = minutesToPx(timeToMinutes(slot.startTime));
  const height = Math.max(durationPx(slot.startTime, slot.endTime), 28);
  const isTall = height > 48;

  return (
    <div
      className={cn(
        "absolute left-0.5 right-0.5 rounded-lg border px-2 py-1 cursor-pointer group overflow-hidden transition-all",
        TYPE_STYLES[slot.type]
      )}
      style={{ top, height, borderLeftColor: courseColor, borderLeftWidth: 3 }}
      onClick={onEdit}
    >
      <p className="text-[10px] font-semibold text-white/90 truncate leading-tight">
        {courseCode || slot.type}
      </p>
      {isTall && (
        <>
          <p className={cn("text-[9px] capitalize leading-tight mt-0.5", TYPE_LABEL_COLORS[slot.type])}>
            {slot.type}
          </p>
          {slot.location && (
            <p className="text-[9px] text-white/35 truncate mt-0.5 flex items-center gap-0.5">
              <MapPin size={7} /> {slot.location}
            </p>
          )}
        </>
      )}
      <button
        onClick={e => { e.stopPropagation(); onDelete(); }}
        className="absolute top-0.5 right-0.5 p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-white/30 hover:text-red-400 transition-all"
      >
        <X size={9} />
      </button>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────
export function TimetablePage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editSlot, setEditSlot] = useState<TimetableSlot | null>(null);
  const [form, setForm] = useState<SlotForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const { currentUser } = useAuth();
  const { courses } = useCourses();
  const { slots, loading } = useTimetable();

  function openNew(dayOfWeek?: number) {
    setEditSlot(null);
    setForm({ ...EMPTY_FORM, dayOfWeek: dayOfWeek ?? 0, courseId: courses[0]?.id || "" });
    setModalOpen(true);
  }

  function openEdit(slot: TimetableSlot) {
    setEditSlot(slot);
    setForm({
      courseId: slot.courseId,
      type: slot.type,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      location: slot.location || "",
      instructor: slot.instructor || "",
      notes: slot.notes || "",
    });
    setModalOpen(true);
  }

  async function handleSave() {
    if (!currentUser || !form.courseId) {
      toast.error("Please select a course");
      return;
    }
    if (timeToMinutes(form.endTime) <= timeToMinutes(form.startTime)) {
      toast.error("End time must be after start time");
      return;
    }
    setSaving(true);
    try {
      const data = {
        courseId: form.courseId,
        type: form.type,
        dayOfWeek: form.dayOfWeek,
        startTime: form.startTime,
        endTime: form.endTime,
        ...(form.location && { location: form.location }),
        ...(form.instructor && { instructor: form.instructor }),
        ...(form.notes && { notes: form.notes }),
      };
      if (editSlot) {
        await updateSlot(currentUser.uid, editSlot.id, data);
        toast.success("Class updated");
      } else {
        await createSlot(currentUser.uid, data);
        toast.success("Class added");
      }
      setModalOpen(false);
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slot: TimetableSlot) {
    if (!currentUser) return;
    try {
      await deleteSlot(currentUser.uid, slot.id);
      toast.success("Class removed");
    } catch {
      toast.error("Failed to delete");
    }
  }

  const slotsOnDay = (day: number) => slots.filter(s => s.dayOfWeek === day);

  const timeLabels = Array.from(
    { length: END_HOUR - START_HOUR },
    (_, i) => `${(START_HOUR + i).toString().padStart(2, "0")}:00`
  );

  // Current time indicator
  const now = new Date();
  const currentDayOfWeek = now.getDay() - 1; // 0=Mon
  const currentTimeMinutes = now.getHours() * 60 + now.getMinutes();
  const currentTimePx = minutesToPx(currentTimeMinutes);
  const isCurrentDay = (day: number) => day === currentDayOfWeek && currentDayOfWeek >= 0 && currentDayOfWeek <= 4;
  const isCurrentTimeVisible = currentTimeMinutes >= START_HOUR * 60 && currentTimeMinutes <= END_HOUR * 60;

  return (
    <div className="p-6 max-w-[1400px] space-y-5">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-xl font-bold text-white/95">Timetable</h1>
          <p className="text-sm text-white/40 mt-0.5">
            {slots.length} class{slots.length !== 1 ? "es" : ""} scheduled this week
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Legend */}
          <div className="hidden sm:flex items-center gap-3 mr-2">
            {CLASS_TYPES.slice(0, 4).map(t => (
              <div key={t.value} className="flex items-center gap-1.5">
                <div className={cn("w-2 h-2 rounded-sm", TYPE_STYLES[t.value].split(" ")[1])} />
                <span className="text-[10px] text-white/40 capitalize">{t.label}</span>
              </div>
            ))}
          </div>
          <Button size="sm" onClick={() => openNew()}>
            <Plus size={14} /> Add Class
          </Button>
        </div>
      </motion.div>

      {/* Empty state */}
      {!loading && slots.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="glass rounded-2xl p-12 text-center"
        >
          <CalendarDays size={40} className="text-white/10 mx-auto mb-3" />
          <p className="text-white/40 mb-1">No classes scheduled yet</p>
          <p className="text-xs text-white/20 mb-5">Add your weekly lecture, tutorial, and lab times</p>
          <Button onClick={() => openNew()}><Plus size={14} /> Add Your First Class</Button>
        </motion.div>
      )}

      {/* Timetable grid */}
      {(loading || slots.length > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="glass rounded-2xl overflow-hidden"
        >
          {/* Day headers */}
          <div className="grid border-b border-white/[0.06]" style={{ gridTemplateColumns: "52px repeat(5, 1fr)" }}>
            <div className="border-r border-white/[0.04]" />
            {DAYS.map((day, i) => (
              <div
                key={day}
                className={cn(
                  "py-2.5 px-3 text-center border-r border-white/[0.04] last:border-r-0",
                  isCurrentDay(i) ? "bg-indigo-500/[0.08]" : ""
                )}
              >
                <p className={cn("text-xs font-semibold", isCurrentDay(i) ? "text-indigo-300" : "text-white/50")}>
                  {day}
                </p>
                {isCurrentDay(i) && (
                  <div className="w-1 h-1 bg-indigo-400 rounded-full mx-auto mt-1" />
                )}
              </div>
            ))}
          </div>

          {/* Grid body */}
          <div className="overflow-y-auto" style={{ maxHeight: "calc(100vh - 240px)" }}>
            <div className="grid relative" style={{ gridTemplateColumns: "52px repeat(5, 1fr)" }}>
              {/* Time labels */}
              <div className="border-r border-white/[0.04] relative" style={{ height: TOTAL_HEIGHT }}>
                {timeLabels.map((t, i) => (
                  <div
                    key={t}
                    className="absolute w-full flex items-start justify-end pr-2"
                    style={{ top: i * SLOT_HEIGHT - 6, height: SLOT_HEIGHT }}
                  >
                    <span className="text-[9px] text-white/25 font-medium">{t}</span>
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {DAYS.map((_, dayIdx) => (
                <div
                  key={dayIdx}
                  className={cn(
                    "relative border-r border-white/[0.04] last:border-r-0",
                    isCurrentDay(dayIdx) ? "bg-indigo-500/[0.04]" : ""
                  )}
                  style={{ height: TOTAL_HEIGHT }}
                  onClick={() => openNew(dayIdx)}
                >
                  {/* Hour lines */}
                  {timeLabels.map((_, i) => (
                    <div
                      key={i}
                      className="absolute w-full border-t border-white/[0.04]"
                      style={{ top: i * SLOT_HEIGHT }}
                    />
                  ))}
                  {/* Half-hour lines */}
                  {timeLabels.map((_, i) => (
                    <div
                      key={`h${i}`}
                      className="absolute w-full border-t border-white/[0.02]"
                      style={{ top: i * SLOT_HEIGHT + SLOT_HEIGHT / 2 }}
                    />
                  ))}

                  {/* Current time indicator */}
                  {isCurrentDay(dayIdx) && isCurrentTimeVisible && (
                    <div
                      className="absolute left-0 right-0 z-10 pointer-events-none"
                      style={{ top: currentTimePx }}
                    >
                      <div className="relative flex items-center">
                        <div className="w-2 h-2 rounded-full bg-red-400 -ml-1 flex-shrink-0" />
                        <div className="flex-1 h-px bg-red-400/60" />
                      </div>
                    </div>
                  )}

                  {/* Class blocks */}
                  {slotsOnDay(dayIdx).map(slot => {
                    const course = courses.find(c => c.id === slot.courseId);
                    return (
                      <SlotBlock
                        key={slot.id}
                        slot={slot}
                        courseColor={course?.color}
                        courseName={course?.name}
                        courseCode={course?.code}
                        onEdit={() => { openEdit(slot); }}
                        onDelete={() => handleDelete(slot)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Add/Edit modal ── */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              onClick={e => e.stopPropagation()}
              className="bg-[#111320] border border-white/[0.08] rounded-2xl p-5 w-full max-w-md shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-white/90">
                  {editSlot ? "Edit Class" : "Add Class"}
                </h2>
                <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-white/[0.06] text-white/40">
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-3">
                {/* Course */}
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Course *</label>
                  <select
                    value={form.courseId}
                    onChange={e => setForm(f => ({ ...f, courseId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                  >
                    <option value="">Select course…</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Type + Day */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-white/50 mb-1 block">Type</label>
                    <select
                      value={form.type}
                      onChange={e => setForm(f => ({ ...f, type: e.target.value as ClassType }))}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                    >
                      {CLASS_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-white/50 mb-1 block">Day</label>
                    <select
                      value={form.dayOfWeek}
                      onChange={e => setForm(f => ({ ...f, dayOfWeek: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                    >
                      {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                    </select>
                  </div>
                </div>

                {/* Times */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-white/50 mb-1 block">Start time</label>
                    <input
                      type="time"
                      value={form.startTime}
                      onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/50 mb-1 block">End time</label>
                    <input
                      type="time"
                      value={form.endTime}
                      onChange={e => setForm(f => ({ ...f, endTime: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                {/* Location */}
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Location</label>
                  <Input
                    icon={<MapPin size={13} />}
                    placeholder="e.g. Room 201, Building A"
                    value={form.location}
                    onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                  />
                </div>

                {/* Instructor */}
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Instructor</label>
                  <Input
                    icon={<User size={13} />}
                    placeholder="Dr. Smith"
                    value={form.instructor}
                    onChange={e => setForm(f => ({ ...f, instructor: e.target.value }))}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 mt-5">
                <Button className="flex-1" onClick={handleSave} disabled={saving || !form.courseId}>
                  {saving ? "Saving…" : editSlot ? "Save Changes" : "Add Class"}
                </Button>
                {editSlot && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { handleDelete(editSlot); setModalOpen(false); }}
                    className="text-red-400 border-red-500/20 hover:bg-red-500/10"
                  >
                    <Trash2 size={13} />
                  </Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

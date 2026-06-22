import { useState } from "react";
import type { FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, ChevronRight, Plus, Clock, BookOpen, ClipboardList, X
} from "lucide-react";
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, isSameMonth, isSameDay, isToday, addMonths, subMonths,
  addWeeks, subWeeks, parseISO
} from "date-fns";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { getDaysUntil, getUrgencyColor } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { useAssignments } from "@/hooks/useAssignments";
import { useCourses } from "@/hooks/useCourses";
import { createEvent, deleteEvent } from "@/services/events.service";
import type { CalendarEvent } from "@/types";
import toast from "react-hot-toast";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };
type ViewMode = "month" | "week" | "agenda";

const eventTypeColors: Record<string, string> = {
  assignment: "#6366f1", exam: "#ec4899", lecture: "#3b82f6",
  tutorial: "#14b8a6", event: "#f59e0b", milestone: "#8b5cf6",
};

export function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const { currentUser } = useAuth();
  const { events } = useCalendarEvents();
  const { assignments } = useAssignments();
  const { courses } = useCourses();

  const [newEvent, setNewEvent] = useState({
    title: "",
    start: "",
    end: "",
    type: "event" as CalendarEvent["type"],
    color: "#f59e0b",
    courseId: "",
    allDay: true,
  });

  const getEventsForDay = (day: Date) =>
    events.filter(e => isSameDay(parseISO(e.start), day));

  const navigate = (direction: 1 | -1) => {
    if (viewMode === "month") setCurrentDate(d => direction === 1 ? addMonths(d, 1) : subMonths(d, 1));
    else if (viewMode === "week") setCurrentDate(d => direction === 1 ? addWeeks(d, 1) : subWeeks(d, 1));
  };

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calDays = eachDayOfInterval({ start: calStart, end: calEnd });

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: endOfWeek(currentDate, { weekStartsOn: 1 }) });
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const upcoming = assignments
    .filter(a => a.status !== "submitted" && a.status !== "graded")
    .slice(0, 8);

  const dayEventsModal = selectedDay ? getEventsForDay(selectedDay) : [];

  async function handleAddEvent(e: FormEvent) {
    e.preventDefault();
    if (!currentUser || !newEvent.title || !newEvent.start) return;
    setSaving(true);
    try {
      const course = courses.find(c => c.id === newEvent.courseId);
      await createEvent(currentUser.uid, {
        title: newEvent.title,
        start: newEvent.start,
        end: newEvent.end || undefined,
        type: newEvent.type,
        color: course?.color || newEvent.color,
        courseId: newEvent.courseId || undefined,
        allDay: newEvent.allDay,
      });
      toast.success("Event added!");
      setAddOpen(false);
      setNewEvent({ title: "", start: "", end: "", type: "event", color: "#f59e0b", courseId: "", allDay: true });
    } catch {
      toast.error("Failed to add event");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEvent(eventId: string) {
    if (!currentUser || !confirm("Delete this event?")) return;
    try {
      await deleteEvent(currentUser.uid, eventId);
      setSelectedEvent(null);
      toast.success("Event deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  return (
    <div className="p-6 space-y-4 max-w-[1600px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">Calendar</h1>
          <p className="text-sm text-white/40 mt-0.5">Schedule and upcoming deadlines</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/[0.06]">
            {(["month", "week", "agenda"] as ViewMode[]).map(v => (
              <button key={v} onClick={() => setViewMode(v)} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all", viewMode === v ? "bg-white/[0.08] text-white" : "text-white/50 hover:text-white/80")}>
                {v}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => setAddOpen(true)}><Plus size={14} /> Add Event</Button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        <motion.div {...fadeUp} className="xl:col-span-3">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
              <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-white/[0.06] text-white/50 hover:text-white transition-all"><ChevronLeft size={16} /></button>
              <h2 className="text-base font-semibold text-white/90">
                {viewMode === "month" && format(currentDate, "MMMM yyyy")}
                {viewMode === "week" && `${format(weekStart, "MMM d")} – ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), "MMM d, yyyy")}`}
                {viewMode === "agenda" && "Upcoming Events"}
              </h2>
              <div className="flex items-center gap-2">
                <button onClick={() => setCurrentDate(new Date())} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors px-2 py-1 rounded-lg hover:bg-indigo-500/10">Today</button>
                <button onClick={() => navigate(1)} className="p-2 rounded-lg hover:bg-white/[0.06] text-white/50 hover:text-white transition-all"><ChevronRight size={16} /></button>
              </div>
            </div>

            {viewMode === "month" && (
              <>
                <div className="grid grid-cols-7 border-b border-white/[0.05]">
                  {dayNames.map(d => <div key={d} className="px-2 py-2 text-center text-[11px] font-medium text-white/35 uppercase tracking-wider">{d}</div>)}
                </div>
                <div className="grid grid-cols-7">
                  {calDays.map((day, i) => {
                    const dayEvents = getEventsForDay(day);
                    const inMonth = isSameMonth(day, currentDate);
                    const today = isToday(day);
                    return (
                      <div key={i} onClick={() => setSelectedDay(day)} className={cn("min-h-[90px] p-1.5 border-b border-r border-white/[0.04] cursor-pointer transition-colors last:border-r-0 hover:bg-white/[0.03]", !inMonth && "opacity-30", today && "bg-indigo-500/[0.06]", i % 7 === 6 && "border-r-0")}>
                        <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-xs mb-1 transition-colors", today ? "bg-indigo-500 text-white font-bold" : "text-white/60 hover:text-white")}>
                          {format(day, "d")}
                        </div>
                        <div className="space-y-0.5">
                          {dayEvents.slice(0, 3).map(event => (
                            <div key={event.id} onClick={e => { e.stopPropagation(); setSelectedEvent(event); }} className="text-[10px] px-1.5 py-0.5 rounded truncate font-medium cursor-pointer hover:opacity-80 transition-opacity" style={{ backgroundColor: (event.color || eventTypeColors[event.type]) + "30", color: event.color || eventTypeColors[event.type] }}>
                              {event.title}
                            </div>
                          ))}
                          {dayEvents.length > 3 && <div className="text-[9px] text-white/30 pl-1">+{dayEvents.length - 3} more</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {viewMode === "week" && (
              <>
                <div className="grid grid-cols-7 border-b border-white/[0.05]">
                  {weekDays.map((day, i) => (
                    <div key={i} className={cn("p-3 text-center border-r border-white/[0.04] last:border-r-0", isToday(day) && "bg-indigo-500/[0.06]")}>
                      <p className="text-xs text-white/40 uppercase">{format(day, "EEE")}</p>
                      <p className={cn("text-lg font-bold mt-0.5", isToday(day) ? "text-indigo-400" : "text-white/80")}>{format(day, "d")}</p>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 min-h-[400px]">
                  {weekDays.map((day, i) => {
                    const dayEvents = getEventsForDay(day);
                    return (
                      <div key={i} className={cn("p-2 border-r border-white/[0.04] last:border-r-0 space-y-1 min-h-[400px]", isToday(day) && "bg-indigo-500/[0.03]")}>
                        {dayEvents.map(event => (
                          <div key={event.id} onClick={() => setSelectedEvent(event)} className="text-xs px-2 py-1.5 rounded-lg cursor-pointer hover:opacity-80 transition-opacity" style={{ backgroundColor: (event.color || eventTypeColors[event.type]) + "25", color: event.color || eventTypeColors[event.type], borderLeft: `2px solid ${event.color || eventTypeColors[event.type]}` }}>
                            <p className="font-medium truncate">{event.title}</p>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {viewMode === "agenda" && (
              <div className="divide-y divide-white/[0.04]">
                {events.length === 0 ? (
                  <p className="text-sm text-white/40 text-center py-8">No events. Add some!</p>
                ) : events.map(event => (
                  <div key={event.id} onClick={() => setSelectedEvent(event)} className="flex items-center gap-4 px-5 py-3 hover:bg-white/[0.04] transition-colors cursor-pointer">
                    <div className="w-16 text-right">
                      <p className="text-xs font-medium text-white/60">{format(parseISO(event.start), "MMM d")}</p>
                      <p className="text-[10px] text-white/30">{format(parseISO(event.start), "EEE")}</p>
                    </div>
                    <div className="w-1.5 h-8 rounded-full flex-shrink-0" style={{ backgroundColor: event.color || eventTypeColors[event.type] }} />
                    <div className="flex-1"><p className="text-sm font-medium text-white/85">{event.title}</p></div>
                    <Badge variant="purple" className="capitalize">{event.type}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </motion.div>

        {/* Sidebar */}
        <motion.div {...fadeUp} className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Legend</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {Object.entries(eventTypeColors).map(([type, color]) => (
                <div key={type} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: color }} />
                  <span className="text-xs text-white/60 capitalize">{type}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Upcoming Deadlines</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {upcoming.length === 0 ? (
                <p className="text-xs text-white/40 text-center py-2">No upcoming deadlines</p>
              ) : upcoming.map(a => {
                const days = getDaysUntil(a.dueDate);
                return (
                  <div key={a.id} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-white/[0.04] transition-colors">
                    <div className="w-1 h-full min-h-[36px] rounded-full flex-shrink-0 mt-0.5" style={{ backgroundColor: a.courseColor }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-white/80 truncate">{a.title}</p>
                      <p className="text-[10px] text-white/40">{a.courseCode}</p>
                    </div>
                    <span className={cn("text-xs font-semibold flex-shrink-0", getUrgencyColor(days))}>
                      {days < 0 ? `${Math.abs(days)}d ago` : days === 0 ? "Today" : `${days}d`}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Event detail modal */}
      <Modal open={!!selectedEvent} onClose={() => setSelectedEvent(null)} title="Event Details" size="sm">
        {selectedEvent && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: selectedEvent.color || eventTypeColors[selectedEvent.type] }} />
              <h3 className="text-base font-semibold text-white/90">{selectedEvent.title}</h3>
            </div>
            <p className="text-sm text-white/50">{format(parseISO(selectedEvent.start), "EEEE, MMMM d, yyyy")}</p>
            <Badge variant="purple">{selectedEvent.type}</Badge>
            <button onClick={() => handleDeleteEvent(selectedEvent.id)} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10 transition-colors mt-2">
              <X size={13} /> Delete Event
            </button>
          </div>
        )}
      </Modal>

      {/* Day events modal */}
      <Modal open={!!selectedDay && !selectedEvent} onClose={() => setSelectedDay(null)} title={selectedDay ? format(selectedDay, "EEEE, MMMM d") : ""} size="sm">
        {selectedDay && (
          <div className="space-y-2">
            {dayEventsModal.length === 0 ? (
              <p className="text-sm text-white/40 text-center py-4">No events on this day</p>
            ) : dayEventsModal.map(event => (
              <div key={event.id} className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03]">
                <div className="w-2 h-8 rounded-full" style={{ backgroundColor: event.color || eventTypeColors[event.type] }} />
                <div>
                  <p className="text-sm font-medium text-white/85">{event.title}</p>
                  <Badge variant="default" className="mt-1 capitalize">{event.type}</Badge>
                </div>
              </div>
            ))}
            <Button size="sm" className="w-full mt-2" onClick={() => { setSelectedDay(null); setAddOpen(true); }}>
              <Plus size={13} /> Add Event
            </Button>
          </div>
        )}
      </Modal>

      {/* Add event modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Event" size="sm">
        <form onSubmit={handleAddEvent} className="space-y-3">
          <div>
            <label className="text-xs text-white/50 mb-1 block">Title *</label>
            <Input placeholder="Event title" value={newEvent.title} onChange={e => setNewEvent(p => ({ ...p, title: e.target.value }))} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-white/50 mb-1 block">Date *</label>
              <Input type="date" value={newEvent.start} onChange={e => setNewEvent(p => ({ ...p, start: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Type</label>
              <select className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none" value={newEvent.type} onChange={e => setNewEvent(p => ({ ...p, type: e.target.value as CalendarEvent["type"] }))}>
                {Object.keys(eventTypeColors).map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </div>
          </div>
          {courses.length > 0 && (
            <div>
              <label className="text-xs text-white/50 mb-1 block">Course (optional)</label>
              <select className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none" value={newEvent.courseId} onChange={e => setNewEvent(p => ({ ...p, courseId: e.target.value }))}>
                <option value="">No course</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}
              </select>
            </div>
          )}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Adding..." : "Add Event"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}

import { useMemo } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp, TrendingDown, BookOpen, ClipboardList, Brain, Plus,
  ArrowRight, Target, Clock, Zap, AlertTriangle, CheckCircle, TableProperties
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { Button } from "@/components/ui/Button";
import { formatDate, getDaysUntil, getUrgencyColor, calculateWAM } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useAssignments } from "@/hooks/useAssignments";
import { useTimetable } from "@/hooks/useTimetable";

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4 },
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-lg px-3 py-2 text-xs">
      <p className="text-white/60 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: {p.value}</p>
      ))}
    </div>
  );
};

function AssignmentHeatmap() {
  const cells = Array.from({ length: 7 * 20 }, (_, i) => ({
    value: Math.floor(Math.random() * 5),
    key: i,
  }));
  return (
    <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(20, 1fr)" }}>
      {cells.map(cell => (
        <div key={cell.key} className={`w-full aspect-square rounded-[2px] heatmap-${cell.value}`} />
      ))}
    </div>
  );
}

const DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export function Dashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { courses } = useCourses();
  const { assignments } = useAssignments();
  const { slots } = useTimetable();

  const wam = useMemo(() => {
    const graded = courses.filter(c => c.currentMark !== undefined);
    if (!graded.length) return 0;
    return calculateWAM(graded.map(c => ({ mark: c.currentMark!, credits: c.credits })));
  }, [courses]);

  // Predicted WAM: average of current marks + 75 for ungraded courses
  const predictedWam = useMemo(() => {
    if (!courses.length) return 0;
    return calculateWAM(courses.map(c => ({
      mark: c.currentMark ?? 75,
      credits: c.credits,
    })));
  }, [courses]);

  const degreeCompletion = profile
    ? Math.round((profile.completedCredits / (profile.totalCredits || 240)) * 100)
    : 0;

  const upcoming = assignments
    .filter(a => a.status !== "submitted" && a.status !== "graded")
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  const nextDeadline = upcoming[0] ?? null;
  const nextDeadlineDays = nextDeadline ? getDaysUntil(nextDeadline.dueDate) : null;

  // Stress level: count assignments due in the next 7 days
  const urgentCount = upcoming.filter(a => getDaysUntil(a.dueDate) <= 7 && getDaysUntil(a.dueDate) >= 0).length;
  const stressLevel = urgentCount >= 3 ? "High" : urgentCount >= 1 ? "Medium" : "Low";
  const stressColor = urgentCount >= 3 ? "text-red-400" : urgentCount >= 1 ? "text-yellow-400" : "text-emerald-400";
  const stressGradient = urgentCount >= 3 ? "from-red-500/20 to-rose-500/10" : urgentCount >= 1 ? "from-yellow-500/20 to-amber-500/10" : "from-emerald-500/20 to-teal-500/10";

  const subjectBreakdown = courses
    .filter(c => c.currentMark !== undefined)
    .map(c => ({ name: c.code, credits: c.credits, mark: c.currentMark!, color: c.color }));

  const gradeHistory = useMemo(() => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
    return months.map((m, i) => ({ date: m, wam: Math.max(60, wam - (5 - i) * 1.5) }));
  }, [wam]);

  const weeklyStudyHours = [
    { week: "W1", hours: 12 }, { week: "W2", hours: 15 }, { week: "W3", hours: 9 },
    { week: "W4", hours: 18 }, { week: "W5", hours: 22 }, { week: "W6", hours: 14 },
    { week: "W7", hours: 19 }, { week: "W8", hours: 25 }, { week: "W9", hours: 17 },
  ];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const firstName = profile?.name?.split(" ")[0] || "Student";

  // Today's timetable
  const todayDayIndex = new Date().getDay() - 1; // 0=Mon
  const todaySlots = slots
    .filter(s => s.dayOfWeek === todayDayIndex)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const quickActions = [
    { icon: <Plus size={16} />, label: "New Assignment", action: () => navigate("/assignments"), color: "from-indigo-600 to-purple-600" },
    { icon: <Brain size={16} />, label: "AI Marker", action: () => navigate("/ai-marker"), color: "from-purple-600 to-pink-600" },
    { icon: <BookOpen size={16} />, label: "View Courses", action: () => navigate("/courses"), color: "from-teal-600 to-cyan-600" },
    { icon: <ClipboardList size={16} />, label: "Flashcards", action: () => navigate("/flashcards"), color: "from-orange-600 to-amber-600" },
  ];

  return (
    <div className="p-6 space-y-6 max-w-[1600px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white/95">
            Good {greeting}, {firstName} 👋
          </h1>
          <p className="text-sm text-white/40 mt-0.5">
            {profile?.semester || "Semester 1, 2025"} · {profile?.degree || "Your Degree"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/analytics")}>
            <TrendingUp size={14} /> Analytics
          </Button>
          <Button size="sm" onClick={() => navigate("/courses")}>
            <ArrowRight size={14} /> View All
          </Button>
        </div>
      </motion.div>

      {/* Stats row */}
      <motion.div {...fadeUp} className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {/* WAM */}
        <Card className="relative overflow-hidden bg-gradient-to-br from-indigo-500/20 to-purple-500/10 cursor-pointer hover:border-indigo-500/30 transition-colors" onClick={() => navigate("/analytics")}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-2">
              <div className="p-2 rounded-xl bg-white/[0.06]"><Target size={18} className="text-indigo-400" /></div>
              {wam > 0 && (
                <Badge variant="success" className="text-[10px] px-1.5">
                  {wam >= (profile?.targetWAM || 75) ? "On track" : "Below target"}
                </Badge>
              )}
            </div>
            <p className="text-2xl font-bold text-white/95 mt-1">{wam ? wam.toFixed(1) : "—"}</p>
            <p className="text-xs text-white/50 mt-0.5">Current WAM</p>
            <p className="text-xs text-white/30 mt-0.5">Target: {profile?.targetWAM || 75}</p>
          </CardContent>
        </Card>

        {/* Predicted WAM */}
        <Card className="relative overflow-hidden bg-gradient-to-br from-violet-500/20 to-indigo-500/10 cursor-pointer hover:border-violet-500/30 transition-colors" onClick={() => navigate("/analytics")}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-2">
              <div className="p-2 rounded-xl bg-white/[0.06]">
                {predictedWam >= wam
                  ? <TrendingUp size={18} className="text-violet-400" />
                  : <TrendingDown size={18} className="text-orange-400" />}
              </div>
              {wam > 0 && predictedWam !== wam && (
                <span className={cn("text-[10px] font-semibold", predictedWam > wam ? "text-emerald-400" : "text-orange-400")}>
                  {predictedWam > wam ? "+" : ""}{(predictedWam - wam).toFixed(1)}
                </span>
              )}
            </div>
            <p className="text-2xl font-bold text-white/95 mt-1">{predictedWam ? predictedWam.toFixed(1) : "—"}</p>
            <p className="text-xs text-white/50 mt-0.5">Predicted WAM</p>
            <p className="text-xs text-white/30 mt-0.5">+0.5 projected this sem</p>
          </CardContent>
        </Card>

        {/* Next Deadline */}
        <Card className="relative overflow-hidden bg-gradient-to-br from-orange-500/20 to-amber-500/10 cursor-pointer hover:border-orange-500/30 transition-colors" onClick={() => navigate("/assignments")}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-2">
              <div className="p-2 rounded-xl bg-white/[0.06]"><Clock size={18} className="text-orange-400" /></div>
              {upcoming.length > 0 && (
                <Badge variant="warning" className="text-[10px] px-1.5">{upcoming.length} active</Badge>
              )}
            </div>
            {nextDeadline ? (
              <>
                <p className={cn("text-2xl font-bold mt-1", nextDeadlineDays !== null && nextDeadlineDays < 0 ? "text-red-400" : nextDeadlineDays !== null && nextDeadlineDays <= 3 ? "text-orange-300" : "text-white/95")}>
                  {nextDeadlineDays !== null && nextDeadlineDays < 0 ? `${Math.abs(nextDeadlineDays)}d overdue` : nextDeadlineDays === 0 ? "Today" : `${nextDeadlineDays}d`}
                </p>
                <p className="text-xs text-white/50 mt-0.5 truncate">{nextDeadline.title}</p>
                <p className="text-xs text-white/30 mt-0.5">{nextDeadline.courseCode}</p>
              </>
            ) : (
              <>
                <p className="text-2xl font-bold text-white/95 mt-1">—</p>
                <p className="text-xs text-white/50 mt-0.5">Next Deadline</p>
                <p className="text-xs text-white/30 mt-0.5">No pending tasks</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Stress Level */}
        <Card className={cn("relative overflow-hidden bg-gradient-to-br cursor-pointer transition-colors", stressGradient)} onClick={() => navigate("/assignments")}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-2">
              <div className="p-2 rounded-xl bg-white/[0.06]">
                {urgentCount >= 3
                  ? <AlertTriangle size={18} className="text-red-400" />
                  : urgentCount >= 1
                    ? <Zap size={18} className="text-yellow-400" />
                    : <CheckCircle size={18} className="text-emerald-400" />}
              </div>
              {urgentCount > 0 && (
                <span className="text-[10px] text-white/40">{urgentCount} due this week</span>
              )}
            </div>
            <p className={cn("text-2xl font-bold mt-1", stressColor)}>{stressLevel}</p>
            <p className="text-xs text-white/50 mt-0.5">Stress Level</p>
            <p className="text-xs text-white/30 mt-0.5">Score: {urgentCount * 33}/100</p>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* WAM trend */}
        <motion.div {...fadeUp} className="xl:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>WAM Trend</CardTitle>
              <Badge variant="success">+{wam > 0 ? ((wam - gradeHistory[0]?.wam) || 0).toFixed(1) : "0"} pts</Badge>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={gradeHistory}>
                  <defs>
                    <linearGradient id="wamGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[60, 100]} tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="wam" name="WAM" stroke="#6366f1" fill="url(#wamGrad)" strokeWidth={2} dot={{ fill: "#6366f1", r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Subject marks */}
        <motion.div {...fadeUp}>
          <Card>
            <CardHeader><CardTitle>Subject Marks</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {subjectBreakdown.length === 0 ? (
                <p className="text-xs text-white/40 text-center py-4">Add courses with marks to see breakdown</p>
              ) : subjectBreakdown.map(s => (
                <div key={s.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/70">{s.name}</span>
                    <span className="font-medium" style={{ color: s.color }}>{s.mark}%</span>
                  </div>
                  <Progress value={s.mark} className="h-1.5" barClassName={s.mark >= 75 ? "bg-emerald-500" : s.mark >= 60 ? "bg-yellow-500" : "bg-red-500"} />
                </div>
              ))}
              {subjectBreakdown.length === 0 && (
                <Button variant="outline" size="sm" className="w-full" onClick={() => navigate("/courses")}>
                  <Plus size={13} /> Add Courses
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Upcoming assignments */}
        <motion.div {...fadeUp} className="xl:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Upcoming Assignments</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate("/assignments")}>View all <ArrowRight size={12} /></Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcoming.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-white/40 mb-3">No pending assignments</p>
                  <Button size="sm" onClick={() => navigate("/assignments")}><Plus size={13} /> Add Assignment</Button>
                </div>
              ) : upcoming.map(a => {
                const days = getDaysUntil(a.dueDate);
                return (
                  <div
                    key={a.id}
                    onClick={() => navigate(`/assignments/${a.id}`)}
                    className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.04] transition-colors cursor-pointer group"
                  >
                    <div className="w-1 h-10 rounded-full flex-shrink-0" style={{ backgroundColor: a.courseColor }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white/85 truncate">{a.title}</p>
                      <p className="text-xs text-white/40">{a.courseCode} · {a.weighting}%</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={cn("text-xs font-semibold", getUrgencyColor(days))}>
                        {days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Today" : `${days}d`}
                      </p>
                      <p className="text-[10px] text-white/30">{formatDate(a.dueDate)}</p>
                    </div>
                    <Badge variant={a.status === "in_progress" ? "info" : "default"} className="capitalize flex-shrink-0">
                      {a.status.replace("_", " ")}
                    </Badge>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick actions + activity */}
        <motion.div {...fadeUp} className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Quick Actions</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {quickActions.map((action, i) => (
                <button
                  key={i}
                  onClick={action.action}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl bg-gradient-to-br ${action.color} bg-opacity-10 hover:opacity-90 transition-opacity`}
                >
                  {action.icon}
                  <span className="text-[11px] text-white/80 text-center">{action.label}</span>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Study Hours</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={100}>
                <BarChart data={weeklyStudyHours.slice(-6)}>
                  <Bar dataKey="hours" fill="#6366f1" radius={[3, 3, 0, 0]} />
                  <XAxis dataKey="week" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Today's Schedule + Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <motion.div {...fadeUp} className="xl:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>
                Today's Schedule
                <span className="ml-2 text-xs text-white/30 font-normal">
                  {todayDayIndex >= 0 && todayDayIndex <= 4 ? DAYS_SHORT[todayDayIndex] : "Weekend"}
                </span>
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate("/timetable")}>
                <TableProperties size={13} /> Timetable
              </Button>
            </CardHeader>
            <CardContent>
              {todayDayIndex < 0 || todayDayIndex > 4 ? (
                <div className="text-center py-5">
                  <p className="text-sm text-white/30">No classes on weekends 🎉</p>
                </div>
              ) : todaySlots.length === 0 ? (
                <div className="text-center py-5">
                  <p className="text-sm text-white/30 mb-3">No classes scheduled today</p>
                  <Button variant="outline" size="sm" onClick={() => navigate("/timetable")}>
                    <Plus size={13} /> Set Up Timetable
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {todaySlots.map(slot => {
                    const course = courses.find(c => c.id === slot.courseId);
                    const now = new Date();
                    const nowMin = now.getHours() * 60 + now.getMinutes();
                    const startMin = parseInt(slot.startTime.split(":")[0]) * 60 + parseInt(slot.startTime.split(":")[1]);
                    const endMin = parseInt(slot.endTime.split(":")[0]) * 60 + parseInt(slot.endTime.split(":")[1]);
                    const isNow = nowMin >= startMin && nowMin < endMin;
                    const isPast = nowMin >= endMin;
                    return (
                      <div key={slot.id} className={cn(
                        "flex items-center gap-3 p-3 rounded-xl transition-colors",
                        isNow ? "bg-indigo-500/10 border border-indigo-500/20" : "hover:bg-white/[0.03]",
                        isPast ? "opacity-40" : ""
                      )}>
                        <div className="w-1 h-10 rounded-full flex-shrink-0" style={{ backgroundColor: course?.color || "#6366f1" }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-medium text-white/85 truncate">{course?.code || "—"}</p>
                            <span className="text-[10px] text-white/35 capitalize">{slot.type}</span>
                            {isNow && <Badge variant="info" className="text-[9px] px-1 py-0">Now</Badge>}
                          </div>
                          <p className="text-xs text-white/40">{slot.startTime} – {slot.endTime}{slot.location ? ` · ${slot.location}` : ""}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div {...fadeUp}>
          <Card>
            <CardHeader><CardTitle>Activity Heatmap</CardTitle></CardHeader>
            <CardContent>
              <AssignmentHeatmap />
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Courses */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <motion.div {...fadeUp} className="xl:col-span-2">
          <Card>
            <CardHeader><CardTitle>Activity Heatmap</CardTitle></CardHeader>
            <CardContent><AssignmentHeatmap /></CardContent>
          </Card>
        </motion.div>

        <motion.div {...fadeUp}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Courses</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate("/courses")}>
                <ArrowRight size={13} />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {courses.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-xs text-white/40 mb-2">No courses yet</p>
                  <Button size="sm" onClick={() => navigate("/courses")}><Plus size={13} /> Add Course</Button>
                </div>
              ) : courses.slice(0, 4).map(c => (
                <div
                  key={c.id}
                  onClick={() => navigate(`/courses/${c.id}`)}
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg flex-shrink-0" style={{ backgroundColor: c.color + "30", border: `1px solid ${c.color}40` }}>
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-[10px] font-bold" style={{ color: c.color }}>{c.code.slice(0, 4)}</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-white/80 truncate">{c.name}</p>
                    <Progress value={c.progress} className="h-1 mt-1" />
                  </div>
                  {c.currentMark !== undefined && (
                    <span className="text-xs font-semibold text-white/60">{c.currentMark}%</span>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

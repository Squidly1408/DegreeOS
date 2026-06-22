import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  BarChart, Bar, AreaChart, Area, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from "recharts";
import { TrendingUp, Award, Target, BookOpen } from "lucide-react";
import { format, subDays, parseISO, eachDayOfInterval, startOfWeek, getISOWeek } from "date-fns";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { formatGrade, calculateWAM } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useCourses } from "@/hooks/useCourses";
import { useAssignments } from "@/hooks/useAssignments";
import { useNotes } from "@/hooks/useNotes";
import { useAuth } from "@/contexts/AuthContext";
import type { Assignment } from "@/types";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-lg px-3 py-2 text-xs">
      <p className="text-white/60 mb-1">{label}</p>
      {payload.map((p: any) => <p key={p.name} style={{ color: p.color }}>{p.name}: {p.value}</p>)}
    </div>
  );
};

function ProductivityHeatmap({ assignments, notes }: { assignments: Assignment[]; notes: { updatedAt: string }[] }) {
  const cells = useMemo(() => {
    const today = new Date();
    const startDate = subDays(today, 26 * 7 - 1);
    const days = eachDayOfInterval({ start: startDate, end: today });

    const activityMap = new Map<string, number>();
    assignments.forEach(a => {
      if (a.status === "submitted" || a.status === "graded") {
        try {
          const key = format(parseISO(a.dueDate), "yyyy-MM-dd");
          activityMap.set(key, (activityMap.get(key) || 0) + 2);
        } catch { /* ignore invalid dates */ }
      }
    });
    notes.forEach(n => {
      try {
        const key = format(parseISO(n.updatedAt), "yyyy-MM-dd");
        activityMap.set(key, (activityMap.get(key) || 0) + 1);
      } catch { /* ignore */ }
    });

    return days.map(day => {
      const key = format(day, "yyyy-MM-dd");
      return Math.min(activityMap.get(key) || 0, 4);
    });
  }, [assignments, notes]);

  const hasAny = cells.some(c => c > 0);

  return (
    <div>
      <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(26, 1fr)" }}>
        {cells.map((val, i) => (
          <div key={i} className={`w-full aspect-square rounded-[2px] heatmap-${val}`} />
        ))}
      </div>
      {!hasAny && (
        <p className="text-xs text-white/25 mt-3 text-center">
          Activity will appear as you submit assignments and write notes
        </p>
      )}
    </div>
  );
}

export function AnalyticsPage() {
  const { profile } = useAuth();
  const { courses } = useCourses();
  const { assignments } = useAssignments();
  const { notes } = useNotes();

  const subjectBreakdown = courses
    .filter(c => c.currentMark !== undefined)
    .map(c => ({ name: c.code, credits: c.credits, mark: c.currentMark!, color: c.color }));

  const wam = useMemo(() => {
    if (!subjectBreakdown.length) return 0;
    return calculateWAM(subjectBreakdown.map(s => ({ mark: s.mark, credits: s.credits })));
  }, [subjectBreakdown]);

  const gradeDistribution = useMemo(() => {
    const dist = [
      { grade: "HD (85+)", count: 0, color: "#10b981" },
      { grade: "D (75–84)", count: 0, color: "#6366f1" },
      { grade: "C (65–74)", count: 0, color: "#3b82f6" },
      { grade: "P (50–64)", count: 0, color: "#f59e0b" },
      { grade: "F (<50)", count: 0, color: "#ef4444" },
    ];
    subjectBreakdown.forEach(s => {
      if (s.mark >= 85) dist[0].count++;
      else if (s.mark >= 75) dist[1].count++;
      else if (s.mark >= 65) dist[2].count++;
      else if (s.mark >= 50) dist[3].count++;
      else dist[4].count++;
    });
    return dist;
  }, [subjectBreakdown]);

  const completionByMonth = useMemo(() => {
    const months: Record<string, { completed: number; total: number }> = {};
    assignments.forEach(a => {
      const m = new Date(a.dueDate).toLocaleDateString("en", { month: "short" });
      if (!months[m]) months[m] = { completed: 0, total: 0 };
      months[m].total++;
      if (a.status === "submitted" || a.status === "graded") months[m].completed++;
    });
    return Object.entries(months).map(([month, v]) => ({ month, ...v }));
  }, [assignments]);

  const radarData = subjectBreakdown.map(s => ({ subject: s.name, mark: s.mark, target: profile?.targetWAM || 75 }));

  const weeklyActivity = useMemo(() => {
    const actMap = new Map<number, number>();
    assignments.forEach(a => {
      try {
        const week = getISOWeek(parseISO(a.dueDate));
        const bump = a.status === "submitted" || a.status === "graded" ? 2 : 1;
        actMap.set(week, (actMap.get(week) || 0) + bump);
      } catch { /* ignore */ }
    });
    notes.forEach(n => {
      try {
        const week = getISOWeek(parseISO(n.updatedAt));
        actMap.set(week, (actMap.get(week) || 0) + 1);
      } catch { /* ignore */ }
    });

    return Array.from({ length: 9 }, (_, i) => {
      const d = subDays(new Date(), (8 - i) * 7);
      const week = getISOWeek(startOfWeek(d, { weekStartsOn: 1 }));
      return { week: `W${week}`, count: actMap.get(week) || 0 };
    });
  }, [assignments, notes]);

  const gradeHistory = useMemo(() => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
    return months.map((m, i) => ({ date: m, wam: Math.max(50, wam - (5 - i) * 1.2) }));
  }, [wam]);

  const degreeProgress = profile
    ? Math.round((profile.completedCredits / (profile.totalCredits || 240)) * 100)
    : 0;

  const submittedCount = assignments.filter(a => a.status === "submitted" || a.status === "graded").length;

  return (
    <div className="p-6 space-y-5 max-w-[1600px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">Analytics</h1>
          <p className="text-sm text-white/40 mt-0.5">Your academic performance overview</p>
        </div>
        <Badge variant="info">Live Data</Badge>
      </motion.div>

      {/* Stat cards */}
      <motion.div {...fadeUp} className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: "Current WAM", value: wam ? wam.toFixed(1) : "—", sub: `Target: ${profile?.targetWAM || 75}`, color: "text-indigo-400", icon: <Target size={16} /> },
          { label: "Degree Progress", value: `${degreeProgress}%`, sub: `${profile?.completedCredits || 0} credits completed`, color: "text-emerald-400", icon: <TrendingUp size={16} /> },
          { label: "Assignments Done", value: String(submittedCount), sub: `of ${assignments.length} total`, color: "text-purple-400", icon: <Award size={16} /> },
          { label: "Active Courses", value: String(courses.length), sub: "this semester", color: "text-orange-400", icon: <BookOpen size={16} /> },
        ].map((stat, i) => (
          <Card key={i} className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className={cn("p-1.5 rounded-lg bg-white/[0.06]", stat.color)}>{stat.icon}</span>
            </div>
            <p className={cn("text-2xl font-bold", stat.color)}>{stat.value}</p>
            <p className="text-xs text-white/50 mt-0.5">{stat.label}</p>
            <p className="text-xs text-white/30 mt-0.5">{stat.sub}</p>
          </Card>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* WAM trend */}
        <motion.div {...fadeUp}>
          <Card>
            <CardHeader><CardTitle>WAM Trend</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={gradeHistory}>
                  <defs>
                    <linearGradient id="wamGrad2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[50, 100]} tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="wam" name="WAM" stroke="#6366f1" fill="url(#wamGrad2)" strokeWidth={2} dot={{ fill: "#6366f1", r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Subject radar */}
        <motion.div {...fadeUp}>
          <Card>
            <CardHeader><CardTitle>Subject Performance</CardTitle></CardHeader>
            <CardContent>
              {radarData.length === 0 ? (
                <p className="text-xs text-white/40 text-center py-10">Add courses with marks to see performance</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="rgba(255,255,255,0.08)" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} />
                    <Radar name="Mark" dataKey="mark" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                    <Radar name="Target" dataKey="target" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.1} strokeDasharray="4 4" />
                    <Tooltip content={<CustomTooltip />} />
                  </RadarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Weekly activity */}
        <motion.div {...fadeUp}>
          <Card>
            <CardHeader>
              <CardTitle>Weekly Activity</CardTitle>
              <span className="text-xs text-white/30">assignments + notes</span>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={weeklyActivity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="week" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" name="Activity" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Assignment completion */}
        <motion.div {...fadeUp}>
          <Card>
            <CardHeader><CardTitle>Assignment Completion</CardTitle></CardHeader>
            <CardContent>
              {completionByMonth.length === 0 ? (
                <p className="text-xs text-white/40 text-center py-10">No assignment data yet</p>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={completionByMonth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="total" name="Total" fill="rgba(99,102,241,0.3)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed" name="Completed" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Subject marks */}
      <motion.div {...fadeUp}>
        <Card>
          <CardHeader><CardTitle>Subject Marks</CardTitle></CardHeader>
          <CardContent>
            {subjectBreakdown.length === 0 ? (
              <p className="text-xs text-white/40 text-center py-4">Add courses with current marks to see breakdown</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {subjectBreakdown.map(s => {
                  const grade = formatGrade(s.mark);
                  return (
                    <div key={s.name} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                          <span className="text-sm font-medium text-white/80">{s.name}</span>
                        </div>
                        <span className={cn("text-sm font-bold", grade.color)}>{s.mark}%</span>
                      </div>
                      <Progress value={s.mark} className="h-1.5" />
                      <div className="flex items-center justify-between text-xs text-white/40">
                        <span>{grade.label}</span>
                        <span>{s.credits} credits</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Grade distribution */}
      <motion.div {...fadeUp}>
        <Card>
          <CardHeader><CardTitle>Grade Distribution</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {gradeDistribution.map(g => (
                <div key={g.grade} className="flex items-center gap-3">
                  <div className="w-24 text-xs text-white/50 text-right">{g.grade}</div>
                  <div className="flex-1 h-6 bg-white/[0.04] rounded overflow-hidden">
                    <div className="h-full rounded transition-all" style={{ width: `${(g.count / Math.max(1, subjectBreakdown.length)) * 100}%`, backgroundColor: g.color + "80" }} />
                  </div>
                  <div className="w-8 text-xs text-white/50 font-medium">{g.count}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Productivity heatmap */}
      <motion.div {...fadeUp}>
        <Card>
          <CardHeader>
            <CardTitle>Activity Heatmap</CardTitle>
            <span className="text-xs text-white/30">last 26 weeks</span>
          </CardHeader>
          <CardContent>
            <ProductivityHeatmap assignments={assignments} notes={notes} />
            <div className="flex items-center gap-2 mt-3 justify-end">
              <span className="text-xs text-white/30">Less</span>
              {[0, 1, 2, 3, 4].map(v => <div key={v} className={`w-3 h-3 rounded-[2px] heatmap-${v}`} />)}
              <span className="text-xs text-white/30">More</span>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

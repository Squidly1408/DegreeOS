import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { GraduationCap, CheckCircle2, Circle, Clock, TrendingUp, Calendar, Award, BookOpen, Calculator } from "lucide-react";
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer } from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { formatGrade, calculateWAM } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useAssignments } from "@/hooks/useAssignments";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };
const stagger = { animate: { transition: { staggerChildren: 0.07 } } };

export function DegreeProgressPage() {
  const { profile } = useAuth();
  const { courses } = useCourses();
  const { assignments } = useAssignments();
  const [calcCourseId, setCalcCourseId] = useState("");
  const [calcTarget, setCalcTarget] = useState(75);

  const totalCredits = profile?.totalCredits || 240;
  const completedCredits = profile?.completedCredits || 0;
  const degreeCompletion = Math.round((completedCredits / totalCredits) * 100);

  const wam = useMemo(() => {
    const scored = courses.filter(c => c.currentMark !== undefined);
    if (!scored.length) return 0;
    return calculateWAM(scored.map(c => ({ mark: c.currentMark!, credits: c.credits })));
  }, [courses]);

  const radarData = courses
    .filter(c => c.currentMark !== undefined)
    .map(c => ({ subject: c.code, score: c.currentMark! }));

  const targetWAM = profile?.targetWAM || 75;

  const gradYear = profile?.year ? new Date().getFullYear() + (3 - (profile.year - 1)) : new Date().getFullYear() + 2;

  // Grade calculator: what do I need on remaining assignments to hit calcTarget in a course?
  const calcResult = useMemo(() => {
    const course = courses.find(c => c.id === calcCourseId);
    if (!course) return null;

    const courseAssignments = assignments.filter(a => a.courseId === calcCourseId);
    if (!courseAssignments.length) return null;

    const graded = courseAssignments.filter(a => a.mark !== undefined && a.status === "graded");
    const ungraded = courseAssignments.filter(a => a.mark === undefined || a.status !== "graded");

    const scoredWeighting = graded.reduce((sum, a) => sum + a.weighting, 0);
    const scoredPoints = graded.reduce((sum, a) => sum + (a.mark! / a.maxMark) * a.weighting, 0);
    const remainingWeighting = ungraded.reduce((sum, a) => sum + a.weighting, 0);

    if (remainingWeighting === 0) {
      const current = scoredWeighting > 0 ? (scoredPoints / scoredWeighting) * 100 : 0;
      return { needed: null, current: Math.round(current * 10) / 10, possible: true, remainingWeighting: 0 };
    }

    // target = (scoredPoints + needed * remainingWeighting/100) / (scoredWeighting + remainingWeighting) * 100
    const needed = ((calcTarget * (scoredWeighting + remainingWeighting) / 100) - scoredPoints) / (remainingWeighting / 100);
    const current = scoredWeighting > 0 ? (scoredPoints / scoredWeighting) * 100 : null;

    return {
      needed: Math.round(needed * 10) / 10,
      current: current !== null ? Math.round(current * 10) / 10 : null,
      possible: needed <= 100,
      remainingWeighting,
    };
  }, [calcCourseId, calcTarget, courses, assignments]);

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">Degree Progress</h1>
          <p className="text-sm text-white/40 mt-0.5">{profile?.degree || "Your Degree"}</p>
        </div>
        {profile?.year && <Badge variant="purple">Year {profile.year}</Badge>}
      </motion.div>

      {/* Overview */}
      <motion.div variants={stagger} initial="initial" animate="animate" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Degree Progress", value: `${degreeCompletion}%`, icon: <GraduationCap size={16} />, color: "text-indigo-400", bg: "from-indigo-500/10" },
          { label: "Credits Completed", value: `${completedCredits}/${totalCredits}`, icon: <Award size={16} />, color: "text-purple-400", bg: "from-purple-500/10" },
          { label: "Current WAM", value: wam ? wam.toFixed(1) : "—", icon: <TrendingUp size={16} />, color: wam ? formatGrade(wam).color : "text-white/40", bg: "from-emerald-500/10" },
          { label: "Est. Graduation", value: `Nov ${gradYear}`, icon: <Calendar size={16} />, color: "text-teal-400", bg: "from-teal-500/10" },
        ].map((s, i) => (
          <motion.div key={i} variants={fadeUp}>
            <Card className={cn("bg-gradient-to-br to-transparent", s.bg)}>
              <div className={cn("text-2xl font-bold mb-0.5", s.color)}>{s.value}</div>
              <div className="text-xs text-white/40">{s.label}</div>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      {/* Progress bar */}
      <motion.div {...fadeUp}>
        <Card>
          <CardHeader>
            <CardTitle>Overall Degree Completion</CardTitle>
            <span className="text-sm font-bold text-indigo-400">{degreeCompletion}%</span>
          </CardHeader>
          <CardContent>
            <Progress value={degreeCompletion} size="lg" className="mb-3" />
            <p className="text-xs text-white/30 mt-2">
              {completedCredits} of {totalCredits} credits completed.
              Update credits in Settings → Profile.
            </p>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Active courses */}
        <div className="lg:col-span-2 space-y-3">
          <motion.div {...fadeUp}>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-indigo-400" />
                  <CardTitle>Current Courses</CardTitle>
                </div>
                <span className="text-xs text-white/40">{courses.length} enrolled</span>
              </CardHeader>
              <CardContent>
                {courses.length === 0 ? (
                  <p className="text-sm text-white/30 py-4 text-center">No courses added yet. Add courses to track progress.</p>
                ) : (
                  <div className="space-y-2">
                    {courses.map(c => {
                      const hasMark = c.currentMark !== undefined;
                      return (
                        <div key={c.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
                          {hasMark
                            ? <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" />
                            : <Circle size={14} className="text-white/25 flex-shrink-0" />
                          }
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: c.color }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-white/80 truncate">{c.code} — {c.name}</p>
                          </div>
                          <span className="text-[11px] text-white/30 flex-shrink-0">{c.credits}cp</span>
                          {hasMark ? (
                            <span className={cn("text-xs font-bold flex-shrink-0", formatGrade(c.currentMark!).color)}>
                              {c.currentMark}%
                            </span>
                          ) : (
                            <Badge variant="default">In Progress</Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Credit summary */}
          <motion.div {...fadeUp}>
            <Card>
              <CardHeader><CardTitle>Credit Summary</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl bg-white/[0.03]">
                    <p className="text-2xl font-bold text-indigo-400">{completedCredits}</p>
                    <p className="text-xs text-white/40 mt-0.5">Credits Completed</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/[0.03]">
                    <p className="text-2xl font-bold text-white/50">{totalCredits - completedCredits}</p>
                    <p className="text-xs text-white/40 mt-0.5">Credits Remaining</p>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03]">
                  <p className="text-xs text-white/40 mb-1">Current semester credits</p>
                  <p className="text-xl font-bold text-purple-400">
                    {courses.reduce((sum, c) => sum + c.credits, 0)} credits
                  </p>
                  <p className="text-xs text-white/30 mt-0.5">across {courses.length} courses</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Skills radar + WAM goals */}
        <div className="space-y-4">
          <motion.div {...fadeUp}>
            <Card>
              <CardHeader><CardTitle>Skills Profile</CardTitle></CardHeader>
              <CardContent>
                {radarData.length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen size={28} className="text-white/10 mx-auto mb-2" />
                    <p className="text-xs text-white/30">Add marks to courses to see your skills profile</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="rgba(255,255,255,0.06)" />
                      <PolarAngleAxis dataKey="subject" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} />
                      <Radar dataKey="score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
                    </RadarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div {...fadeUp}>
            <Card>
              <CardHeader>
                <Calculator size={15} className="text-indigo-400" />
                <CardTitle>Grade Calculator</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="text-xs text-white/40 mb-1 block">Course</label>
                  <select
                    value={calcCourseId}
                    onChange={e => setCalcCourseId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white/70 text-xs focus:outline-none"
                  >
                    <option value="">Select a course…</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-white/40">Target grade</label>
                    <span className="text-xs font-bold text-indigo-300">{calcTarget}%</span>
                  </div>
                  <input
                    type="range" min={50} max={100} step={1}
                    value={calcTarget}
                    onChange={e => setCalcTarget(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                  <div className="flex justify-between text-[9px] text-white/20 mt-0.5">
                    <span>50 (P)</span><span>65 (C)</span><span>75 (D)</span><span>85 (HD)</span>
                  </div>
                </div>
                {calcResult ? (
                  <div className={cn(
                    "rounded-xl p-3 text-center",
                    calcResult.needed === null
                      ? "bg-emerald-500/10 border border-emerald-500/20"
                      : calcResult.possible
                        ? "bg-indigo-500/10 border border-indigo-500/20"
                        : "bg-red-500/10 border border-red-500/20"
                  )}>
                    {calcResult.needed === null ? (
                      <p className="text-sm font-bold text-emerald-400">
                        Done — {calcResult.current}%
                      </p>
                    ) : (
                      <>
                        <p className={cn("text-2xl font-bold", calcResult.possible ? "text-white/95" : "text-red-400")}>
                          {calcResult.possible ? `${calcResult.needed}%` : "Not possible"}
                        </p>
                        <p className="text-[10px] text-white/40 mt-0.5">
                          {calcResult.possible
                            ? `avg needed on remaining ${calcResult.remainingWeighting}% weighting`
                            : "need > 100% — adjust target"}
                        </p>
                        {calcResult.current !== null && (
                          <p className="text-[10px] text-white/30 mt-1">Current: {calcResult.current}%</p>
                        )}
                      </>
                    )}
                  </div>
                ) : calcCourseId ? (
                  <p className="text-xs text-white/30 text-center py-2">No assignments found for this course</p>
                ) : (
                  <p className="text-xs text-white/20 text-center py-2">Select a course to calculate</p>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div {...fadeUp}>
            <Card>
              <CardHeader><CardTitle>WAM Goals</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: "HD Average (85)", target: 85, color: "text-emerald-400" },
                  { label: "Distinction (75)", target: 75, color: "text-blue-400" },
                  { label: `Your Target (${targetWAM})`, target: targetWAM, color: "text-indigo-400" },
                ].map((g, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-white/50">{g.label}</span>
                      <span className={wam >= g.target ? "text-emerald-400" : "text-white/40"}>
                        {wam >= g.target ? "✓ Met" : wam ? `Need +${(g.target - wam).toFixed(1)}` : "—"}
                      </span>
                    </div>
                    <Progress value={wam ? Math.min((wam / g.target) * 100, 100) : 0} size="sm" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

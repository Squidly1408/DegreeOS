import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, Pause, RotateCcw, SkipForward, Settings2, X,
  Coffee, Brain, Flame, Clock, CheckCircle2, ChevronRight
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import { useAssignments } from "@/hooks/useAssignments";

// ── Types ──────────────────────────────────────────────────────────────────
type Phase = "work" | "short_break" | "long_break";

interface Session {
  id: string;
  phase: Phase;
  durationMin: number;
  completedAt: string;
  taskLabel?: string;
}

interface Config {
  workMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  longBreakAfter: number;
}

const DEFAULT_CONFIG: Config = {
  workMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakAfter: 4,
};

const PHASE_LABELS: Record<Phase, string> = {
  work: "Focus",
  short_break: "Short Break",
  long_break: "Long Break",
};

const PHASE_COLORS: Record<Phase, string> = {
  work: "#6366f1",
  short_break: "#10b981",
  long_break: "#06b6d4",
};

const PHASE_BG: Record<Phase, string> = {
  work: "from-indigo-500/10 to-purple-500/5",
  short_break: "from-emerald-500/10 to-teal-500/5",
  long_break: "from-cyan-500/10 to-blue-500/5",
};

// ── SVG circular timer ─────────────────────────────────────────────────────
function CircularTimer({ progress, color, size = 220 }: { progress: number; color: string; size?: number }) {
  const r = (size - 16) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - progress);

  return (
    <svg width={size} height={size} className="rotate-[-90deg]">
      {/* Track */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={8}
      />
      {/* Progress */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={color}
        strokeWidth={8}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.5s ease, stroke 0.5s ease" }}
      />
    </svg>
  );
}

// ── Format seconds ────────────────────────────────────────────────────────
function fmt(secs: number) {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

// ── Main component ─────────────────────────────────────────────────────────
export function PomodoroPage() {
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const [phase, setPhase] = useState<Phase>("work");
  const [workCount, setWorkCount] = useState(0);          // completed work sessions this cycle
  const [totalPomodoros, setTotalPomodoros] = useState(0); // total ever
  const [timeLeft, setTimeLeft] = useState(DEFAULT_CONFIG.workMin * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedTask, setSelectedTask] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  const [configDraft, setConfigDraft] = useState<Config>(DEFAULT_CONFIG);

  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { assignments } = useAssignments();
  const activeAssignments = assignments.filter(a => a.status !== "submitted" && a.status !== "graded");

  const phaseDuration = useCallback((p: Phase) => {
    if (p === "work") return config.workMin * 60;
    if (p === "short_break") return config.shortBreakMin * 60;
    return config.longBreakMin * 60;
  }, [config]);

  const progress = 1 - timeLeft / phaseDuration(phase);

  // Tick
  useEffect(() => {
    if (running) {
      tickRef.current = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 1) {
            clearInterval(tickRef.current!);
            handlePhaseEnd();
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    } else {
      clearInterval(tickRef.current!);
    }
    return () => clearInterval(tickRef.current!);
  }, [running, phase]);

  // Update document title
  useEffect(() => {
    if (running) {
      document.title = `${fmt(timeLeft)} · ${PHASE_LABELS[phase]} — DegreeOS`;
    } else {
      document.title = "DegreeOS";
    }
    return () => { document.title = "DegreeOS"; };
  }, [running, timeLeft, phase]);

  function handlePhaseEnd() {
    // Record completed session
    setSessions(prev => [{
      id: Date.now().toString(),
      phase,
      durationMin: config[phase === "work" ? "workMin" : phase === "short_break" ? "shortBreakMin" : "longBreakMin"],
      completedAt: new Date().toISOString(),
      taskLabel: selectedTask || undefined,
    }, ...prev.slice(0, 19)]);

    // Determine next phase
    let nextPhase: Phase;
    let nextWorkCount = workCount;
    let nextTotal = totalPomodoros;

    if (phase === "work") {
      nextTotal = totalPomodoros + 1;
      setTotalPomodoros(nextTotal);
      nextWorkCount = workCount + 1;
      setWorkCount(nextWorkCount);
      nextPhase = nextWorkCount % config.longBreakAfter === 0 ? "long_break" : "short_break";
    } else {
      nextPhase = "work";
    }

    setPhase(nextPhase);
    setTimeLeft(phaseDuration(nextPhase));
    setRunning(false); // pause between phases; user starts next
  }

  function handleSkip() {
    setRunning(false);
    handlePhaseEnd();
  }

  function handleReset() {
    setRunning(false);
    setTimeLeft(phaseDuration(phase));
  }

  function handleFullReset() {
    setRunning(false);
    setPhase("work");
    setWorkCount(0);
    setTimeLeft(config.workMin * 60);
  }

  function startPhase(p: Phase) {
    setRunning(false);
    setPhase(p);
    setTimeLeft(phaseDuration(p));
  }

  function saveConfig() {
    setConfig(configDraft);
    setTimeLeft(configDraft.workMin * 60);
    setPhase("work");
    setRunning(false);
    setWorkCount(0);
    setShowConfig(false);
  }

  const upcomingDots = Array.from({ length: config.longBreakAfter }, (_, i) => i < workCount % config.longBreakAfter);

  return (
    <div className="p-6 max-w-[1000px] space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-xl font-bold text-white/95">Study Timer</h1>
          <p className="text-sm text-white/40 mt-0.5">Pomodoro · {totalPomodoros} sessions completed today</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setConfigDraft(config); setShowConfig(true); }}>
            <Settings2 size={14} /> Configure
          </Button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Main timer ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="lg:col-span-2"
        >
          <div className={cn("rounded-2xl p-6 border border-white/[0.06] bg-gradient-to-br", PHASE_BG[phase])}>
            {/* Phase selector tabs */}
            <div className="flex gap-1 mb-6">
              {(["work", "short_break", "long_break"] as Phase[]).map(p => (
                <button
                  key={p}
                  onClick={() => startPhase(p)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                    phase === p
                      ? "bg-white/[0.12] text-white/90"
                      : "text-white/35 hover:text-white/60 hover:bg-white/[0.05]"
                  )}
                >
                  {PHASE_LABELS[p]}
                </button>
              ))}
            </div>

            {/* Timer display */}
            <div className="flex flex-col items-center py-4">
              <div className="relative">
                <CircularTimer progress={progress} color={PHASE_COLORS[phase]} size={220} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={timeLeft}
                      initial={{ opacity: 0.6, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="text-5xl font-bold text-white/95 font-mono tabular-nums"
                    >
                      {fmt(timeLeft)}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-xs text-white/35 mt-1">{PHASE_LABELS[phase]}</span>
                </div>
              </div>

              {/* Session dots */}
              <div className="flex items-center gap-2 mt-4 mb-6">
                {upcomingDots.map((done, i) => (
                  <div
                    key={i}
                    className={cn(
                      "w-2 h-2 rounded-full transition-all",
                      done ? "bg-indigo-400 scale-110" : "bg-white/10"
                    )}
                  />
                ))}
                <span className="text-[10px] text-white/25 ml-1">→ long break</span>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-3">
                <button
                  onClick={handleReset}
                  className="p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] text-white/50 hover:text-white/80 transition-all"
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  onClick={() => setRunning(!running)}
                  className="flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-semibold text-white transition-all shadow-lg"
                  style={{ backgroundColor: PHASE_COLORS[phase], boxShadow: `0 4px 20px ${PHASE_COLORS[phase]}50` }}
                >
                  {running ? <><Pause size={18} /> Pause</> : <><Play size={18} /> {timeLeft === phaseDuration(phase) ? "Start" : "Resume"}</>}
                </button>
                <button
                  onClick={handleSkip}
                  className="p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] text-white/50 hover:text-white/80 transition-all"
                >
                  <SkipForward size={16} />
                </button>
              </div>
            </div>

            {/* Task selector */}
            <div className="mt-2 pt-4 border-t border-white/[0.06]">
              <label className="text-xs text-white/40 mb-1.5 block">Focusing on</label>
              <select
                value={selectedTask}
                onChange={e => setSelectedTask(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/65 text-sm focus:outline-none"
              >
                <option value="">— Pick a task (optional) —</option>
                {activeAssignments.map(a => (
                  <option key={a.id} value={a.title}>{a.courseCode} · {a.title}</option>
                ))}
                <option value="Lectures">Watching Lectures</option>
                <option value="Reading">Reading / Textbook</option>
                <option value="Revision">Revision</option>
                <option value="Flashcards">Flashcards</option>
              </select>
            </div>
          </div>
        </motion.div>

        {/* ── Stats + history ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-4"
        >
          {/* Today's stats */}
          <div className="glass rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-white/50 uppercase tracking-wider">Today</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: <Flame size={14} className="text-orange-400" />, label: "Pomodoros", value: totalPomodoros },
                {
                  icon: <Clock size={14} className="text-indigo-400" />,
                  label: "Focus time",
                  value: `${Math.round(sessions.filter(s => s.phase === "work").reduce((acc, s) => acc + s.durationMin, 0))}m`
                },
                { icon: <Coffee size={14} className="text-emerald-400" />, label: "Breaks", value: sessions.filter(s => s.phase !== "work").length },
                { icon: <Brain size={14} className="text-purple-400" />, label: "Streak", value: `${workCount % config.longBreakAfter}/${config.longBreakAfter}` },
              ].map((stat, i) => (
                <div key={i} className="bg-white/[0.03] rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 mb-1">{stat.icon}<span className="text-[10px] text-white/35">{stat.label}</span></div>
                  <p className="text-lg font-bold text-white/85">{stat.value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Session history */}
          <div className="glass rounded-2xl p-4">
            <p className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-3">Recent Sessions</p>
            {sessions.length === 0 ? (
              <div className="text-center py-4">
                <Clock size={24} className="text-white/10 mx-auto mb-2" />
                <p className="text-xs text-white/25">No sessions yet</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {sessions.slice(0, 8).map(s => (
                  <div key={s.id} className="flex items-center gap-2.5 py-1">
                    <div
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: PHASE_COLORS[s.phase] }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-white/65 truncate">
                        {s.taskLabel || PHASE_LABELS[s.phase]}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="text-[10px] text-white/30">{s.durationMin}m</span>
                      <CheckCircle2 size={10} className="text-emerald-400/60" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tips */}
          <div className="glass rounded-2xl p-4">
            <p className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-2">Tips</p>
            <ul className="space-y-1.5">
              {[
                "Remove all distractions before starting",
                "Have water nearby",
                "Stand up during breaks",
                "Review your goal before each session",
              ].map((tip, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <ChevronRight size={10} className="text-white/20 mt-0.5 flex-shrink-0" />
                  <span className="text-[11px] text-white/30">{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      </div>

      {/* ── Config modal ── */}
      <AnimatePresence>
        {showConfig && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setShowConfig(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              onClick={e => e.stopPropagation()}
              className="bg-[#111320] border border-white/[0.08] rounded-2xl p-5 w-full max-w-sm shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-white/90">Timer Settings</h2>
                <button onClick={() => setShowConfig(false)} className="p-1 rounded-lg hover:bg-white/[0.06] text-white/40">
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-4">
                {([
                  { key: "workMin", label: "Focus duration", unit: "min" },
                  { key: "shortBreakMin", label: "Short break", unit: "min" },
                  { key: "longBreakMin", label: "Long break", unit: "min" },
                  { key: "longBreakAfter", label: "Long break after", unit: "sessions" },
                ] as { key: keyof Config; label: string; unit: string }[]).map(({ key, label, unit }) => (
                  <div key={key} className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-white/75">{label}</p>
                      <p className="text-[10px] text-white/30">{unit}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setConfigDraft(d => ({ ...d, [key]: Math.max(1, d[key] - 1) }))}
                        className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] text-white/60 transition-colors flex items-center justify-center text-sm font-bold"
                      >
                        −
                      </button>
                      <span className="text-sm font-semibold text-white/85 w-8 text-center tabular-nums">
                        {configDraft[key]}
                      </span>
                      <button
                        onClick={() => setConfigDraft(d => ({ ...d, [key]: d[key] + 1 }))}
                        className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] text-white/60 transition-colors flex items-center justify-center text-sm font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <Button className="w-full mt-5" onClick={saveConfig}>
                Save & Reset Timer
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

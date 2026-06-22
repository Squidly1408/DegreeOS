import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BrainCircuit, Upload, ChevronRight, Sparkles,
  CheckCircle2, AlertCircle, X
} from "lucide-react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useAssignments } from "@/hooks/useAssignments";
import { analyzeAssignment, extractTextFromFile } from "@/services/ai.service";
import type { AIAnalysisResult } from "@/services/ai.service";
import type { Assignment } from "@/types";
import toast from "react-hot-toast";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

export function AIMarkerPage() {
  const { currentUser } = useAuth();
  const { assignments } = useAssignments();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [manualText, setManualText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AIAnalysisResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeAssignments = assignments.filter(a => a.status !== "submitted" && a.status !== "graded");

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setUploadedFile(file);
  }

  async function handleAnalyze() {
    if (!selectedAssignment) return;
    setAnalyzing(true);
    setStep(3);
    try {
      let text = manualText;
      if (uploadedFile && !text) {
        text = await extractTextFromFile(uploadedFile);
      }
      if (!text.trim()) {
        toast.error("Please provide submission text or upload a file");
        setStep(2);
        setAnalyzing(false);
        return;
      }
      const analysisResult = await analyzeAssignment(
        selectedAssignment.title,
        selectedAssignment.description,
        selectedAssignment.rubric || [],
        text
      );
      setResult(analysisResult);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "AI analysis failed";
      toast.error(msg);
      setStep(2);
    } finally {
      setAnalyzing(false);
    }
  }

  function reset() {
    setStep(1);
    setSelectedAssignment(null);
    setUploadedFile(null);
    setManualText("");
    setResult(null);
  }

  const radarData = result?.criteriaScores?.map(s => ({
    criterion: s.name.split(" ")[0],
    predicted: Math.round((s.predicted / s.max) * 100),
    max: 100,
  })) || [];

  return (
    <div className="p-6 space-y-5 max-w-[1200px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">AI Marker</h1>
          <p className="text-sm text-white/40 mt-0.5">Get AI-powered feedback before submission</p>
        </div>
        <Badge variant="purple" className="text-xs"><Sparkles size={10} /> Powered by GPT-4o</Badge>
      </motion.div>

      {/* Progress steps */}
      <motion.div {...fadeUp} className="flex items-center gap-2">
        {[{ n: 1, label: "Select" }, { n: 2, label: "Upload" }, { n: 3, label: "Analysis" }].map(({ n, label }, i) => (
          <div key={n} className="flex items-center gap-2">
            <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all", step >= n ? "bg-indigo-500 text-white" : "bg-white/[0.06] text-white/30")}>
              {step > n ? <CheckCircle2 size={14} /> : n}
            </div>
            <span className={cn("text-xs", step >= n ? "text-white/70" : "text-white/30")}>{label}</span>
            {i < 2 && <div className={cn("h-px w-8", step > n ? "bg-indigo-500/50" : "bg-white/[0.08]")} />}
          </div>
        ))}
      </motion.div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div key="step1" {...fadeUp}>
            <Card>
              <CardHeader>
                <CardTitle>Select Assignment</CardTitle>
                <p className="text-xs text-white/40">Choose which assignment to analyze</p>
              </CardHeader>
              <CardContent>
                {activeAssignments.length === 0 ? (
                  <div className="text-center py-8">
                    <BrainCircuit size={36} className="text-white/10 mx-auto mb-3" />
                    <p className="text-sm text-white/40">No active assignments found</p>
                    <p className="text-xs text-white/25 mt-1">Add assignments in the Assignments page first</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeAssignments.map(a => (
                      <button
                        key={a.id}
                        onClick={() => { setSelectedAssignment(a); setStep(2); }}
                        className="w-full flex items-center gap-3 p-3 rounded-xl border border-white/[0.06] hover:border-white/[0.12] hover:bg-white/[0.04] transition-all text-left"
                      >
                        <div className="w-2 h-10 rounded-full flex-shrink-0" style={{ backgroundColor: a.courseColor }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white/85 truncate">{a.title}</p>
                          <p className="text-xs text-white/40">{a.courseCode} · {a.weighting}% · {a.type}</p>
                        </div>
                        {a.rubric && a.rubric.length > 0 && <Badge variant="info">{a.rubric.length} criteria</Badge>}
                        <ChevronRight size={14} className="text-white/20" />
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {step === 2 && selectedAssignment && (
          <motion.div key="step2" {...fadeUp} className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{selectedAssignment.title}</CardTitle>
                  <p className="text-xs text-white/40 mt-0.5">{selectedAssignment.courseCode} · {selectedAssignment.weighting}%</p>
                </div>
                <button onClick={() => setStep(1)} className="text-white/30 hover:text-white/60 transition-colors"><X size={16} /></button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-white/[0.12] rounded-xl p-6 text-center cursor-pointer hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-all"
                >
                  <Upload size={24} className="mx-auto text-white/20 mb-2" />
                  {uploadedFile ? (
                    <p className="text-sm text-indigo-400">{uploadedFile.name}</p>
                  ) : (
                    <>
                      <p className="text-sm text-white/40">Click to upload file</p>
                      <p className="text-xs text-white/25 mt-1">.txt, .md, .js, .ts, .py, .java, .pdf supported</p>
                    </>
                  )}
                </div>
                <input ref={fileRef} type="file" className="hidden" onChange={handleFileUpload} accept=".txt,.md,.js,.ts,.py,.java,.cpp,.c,.pdf" />

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-white/[0.06]" />
                  <span className="text-xs text-white/30">or paste text</span>
                  <div className="flex-1 h-px bg-white/[0.06]" />
                </div>

                <textarea
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm placeholder:text-white/25 focus:outline-none focus:border-indigo-500/50 resize-none font-mono"
                  rows={8}
                  placeholder="Paste your assignment submission text here..."
                  value={manualText}
                  onChange={e => setManualText(e.target.value)}
                />

                <div className="flex items-center gap-3">
                  <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                  <Button className="flex-1" onClick={handleAnalyze} disabled={!uploadedFile && !manualText.trim()}>
                    <Sparkles size={14} /> Analyze with AI
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div key="step3" {...fadeUp}>
            {analyzing ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/10 flex items-center justify-center">
                      <BrainCircuit size={28} className="text-indigo-400 animate-pulse" />
                    </div>
                    <div className="absolute inset-0 rounded-2xl border-2 border-indigo-500/30 animate-ping" />
                  </div>
                  <div className="text-center">
                    <p className="text-base font-semibold text-white/80">Analyzing submission...</p>
                    <p className="text-sm text-white/40 mt-1">GPT-4o is reviewing against the rubric</p>
                  </div>
                </CardContent>
              </Card>
            ) : result ? (
              <div className="space-y-4">
                <Card className="bg-gradient-to-br from-indigo-500/10 to-purple-500/5">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-xs text-white/40 mb-1">Predicted Mark</p>
                        <div className="flex items-end gap-2">
                          <span className="text-4xl font-bold gradient-text">{result.predictedMark}</span>
                          <span className="text-lg text-white/40 mb-1">/ {result.maxMark}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-white/40 mb-1">Confidence</p>
                        <Badge variant="info">{result.confidence}%</Badge>
                      </div>
                    </div>
                    <Progress value={(result.predictedMark / result.maxMark) * 100} className="h-2" />
                    <p className="text-xs text-white/50 mt-3">{result.summary}</p>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {radarData.length > 0 && (
                    <Card>
                      <CardHeader><CardTitle>Criteria Breakdown</CardTitle></CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={200}>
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
                    <CardHeader><CardTitle>Rubric Scores</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                      {result.criteriaScores.map(s => (
                        <div key={s.id}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-white/70">{s.name}</span>
                            <span className="text-white/60">{s.predicted}/{s.max}</span>
                          </div>
                          <Progress value={(s.predicted / s.max) * 100} className="h-1.5" />
                          {s.feedback && <p className="text-[10px] text-white/35 mt-1">{s.feedback}</p>}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader><CardTitle className="text-emerald-400">Strengths</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      {result.strengths.map((s, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <CheckCircle2 size={14} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                          <p className="text-sm text-white/60">{s}</p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-orange-400">Areas to Improve</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      {result.improvements.map((s, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <AlertCircle size={14} className="text-orange-400 mt-0.5 flex-shrink-0" />
                          <p className="text-sm text-white/60">{s}</p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader><CardTitle>Simulated Lecturer Feedback</CardTitle></CardHeader>
                  <CardContent>
                    <p className="text-sm text-white/60 leading-relaxed italic">{result.lecturerFeedback}</p>
                  </CardContent>
                </Card>

                <Button variant="outline" onClick={reset} className="w-full">Analyze Another Assignment</Button>
              </div>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

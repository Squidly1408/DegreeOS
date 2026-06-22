import { useState } from "react";
import type { FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Layers, Plus, RotateCcw, ChevronLeft, ChevronRight, Check, X, Brain, Trash2, Sparkles } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Progress } from "@/components/ui/Progress";
import { Tabs } from "@/components/ui/Tabs";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useFlashcards } from "@/hooks/useFlashcards";
import { useNotes } from "@/hooks/useNotes";
import { createFlashcard, deleteFlashcard, recordReview } from "@/services/flashcards.service";
import { generateFlashcards } from "@/services/ai.service";
import type { GeneratedFlashcard } from "@/services/ai.service";
import type { ReviewRating } from "@/services/flashcards.service";
import type { Flashcard } from "@/types";
import toast from "react-hot-toast";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

const difficultyColors: Record<number, string> = { 1: "text-emerald-400", 2: "text-teal-400", 3: "text-yellow-400", 4: "text-orange-400", 5: "text-red-400" };
const difficultyLabels: Record<number, string> = { 1: "Easy", 2: "Easy-Med", 3: "Medium", 4: "Hard", 5: "Very Hard" };

export function FlashcardsPage() {
  const [activeTab, setActiveTab] = useState("review");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionResults, setSessionResults] = useState<Record<string, ReviewRating>>({});
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [reviewMode, setReviewMode] = useState<"due" | "all">("due");
  const [saving, setSaving] = useState(false);

  const [newCard, setNewCard] = useState({ courseId: "", front: "", back: "", tags: "" });

  // AI Generate state
  const [aiCourseId, setAiCourseId] = useState("");
  const [aiNoteId, setAiNoteId] = useState("");
  const [aiText, setAiText] = useState("");
  const [aiCount, setAiCount] = useState(8);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiGenerated, setAiGenerated] = useState<GeneratedFlashcard[]>([]);
  const [aiCreating, setAiCreating] = useState(false);

  const { currentUser } = useAuth();
  const { courses } = useCourses();
  const { flashcards, dueCards } = useFlashcards();
  const { notes } = useNotes();

  const filteredAll = flashcards.filter(f => selectedCourse === "all" || f.courseId === selectedCourse);
  const reviewQueue = (reviewMode === "due" ? dueCards : filteredAll).filter(f => selectedCourse === "all" || f.courseId === selectedCourse);

  const current = reviewQueue[currentIndex];
  const progress = reviewQueue.length > 0 ? (currentIndex / reviewQueue.length) * 100 : 0;
  const known = Object.values(sessionResults).filter(r => r === "know").length;

  const tabs = [
    { id: "review", label: "Review", count: dueCards.length },
    { id: "all", label: "All Cards", count: flashcards.length },
    { id: "create", label: "Create" },
    { id: "ai", label: "AI Generate" },
  ];

  const next = () => {
    setFlipped(false);
    setTimeout(() => setCurrentIndex(i => Math.min(i + 1, reviewQueue.length - 1)), 150);
  };

  const prev = () => {
    setFlipped(false);
    setTimeout(() => setCurrentIndex(i => Math.max(i - 1, 0)), 150);
  };

  async function handleRate(rating: ReviewRating) {
    if (!currentUser || !current) return;
    setSessionResults(r => ({ ...r, [current.id]: rating }));
    try {
      await recordReview(currentUser.uid, current, rating);
    } catch {
      // ignore
    }
    next();
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!currentUser || !newCard.front || !newCard.back) return;
    setSaving(true);
    try {
      await createFlashcard(currentUser.uid, {
        courseId: newCard.courseId,
        front: newCard.front,
        back: newCard.back,
        difficulty: 3,
        tags: newCard.tags.split(",").map(t => t.trim()).filter(Boolean),
      });
      toast.success("Flashcard created!");
      setNewCard({ courseId: "", front: "", back: "", tags: "" });
    } catch {
      toast.error("Failed to create card");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(card: Flashcard) {
    if (!currentUser || !confirm("Delete this card?")) return;
    try {
      await deleteFlashcard(currentUser.uid, card.id);
      toast.success("Card deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  const resetSession = () => {
    setCurrentIndex(0);
    setFlipped(false);
    setSessionResults({});
  };

  function handleNoteSelect(noteId: string) {
    setAiNoteId(noteId);
    if (noteId) {
      const note = notes.find(n => n.id === noteId);
      if (note) {
        setAiText(note.content);
        if (note.courseId && !aiCourseId) setAiCourseId(note.courseId);
      }
    }
  }

  async function handleAIGenerate() {
    if (!aiText.trim()) { toast.error("Paste some content first"); return; }
    setAiGenerating(true);
    setAiGenerated([]);
    try {
      const course = courses.find(c => c.id === aiCourseId);
      const cards = await generateFlashcards(aiText, course?.code || "", aiCount);
      setAiGenerated(cards);
      toast.success(`${cards.length} cards generated!`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setAiGenerating(false);
    }
  }

  async function handleAICreateAll() {
    if (!currentUser || aiGenerated.length === 0) return;
    setAiCreating(true);
    try {
      const course = courses.find(c => c.id === aiCourseId);
      await Promise.all(aiGenerated.map(card =>
        createFlashcard(currentUser.uid, {
          courseId: aiCourseId,
          front: card.front,
          back: card.back,
          difficulty: 3,
          tags: course ? [course.code.toLowerCase()] : [],
        })
      ));
      toast.success(`${aiGenerated.length} flashcards created!`);
      setAiGenerated([]);
      setAiText("");
      setAiNoteId("");
      setActiveTab("all");
    } catch {
      toast.error("Failed to create some cards");
    } finally {
      setAiCreating(false);
    }
  }

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">Flashcards</h1>
          <p className="text-sm text-white/40 mt-0.5">{dueCards.length} cards due for review</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white/60 text-xs focus:outline-none"
            value={selectedCourse}
            onChange={e => { setSelectedCourse(e.target.value); setCurrentIndex(0); setFlipped(false); }}
          >
            <option value="all">All Courses</option>
            {courses.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}
          </select>
        </div>
      </motion.div>

      <motion.div {...fadeUp}>
        <Tabs tabs={tabs} activeTab={activeTab} onChange={tab => { setActiveTab(tab); setCurrentIndex(0); setFlipped(false); }} />
      </motion.div>

      {activeTab === "review" && (
        <motion.div {...fadeUp} className="space-y-4">
          {/* Review mode toggle */}
          <div className="flex items-center gap-2">
            <button onClick={() => { setReviewMode("due"); resetSession(); }} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition-colors", reviewMode === "due" ? "bg-indigo-500/20 text-indigo-300" : "text-white/40 hover:text-white/70")}>
              Due Now ({dueCards.length})
            </button>
            <button onClick={() => { setReviewMode("all"); resetSession(); }} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition-colors", reviewMode === "all" ? "bg-indigo-500/20 text-indigo-300" : "text-white/40 hover:text-white/70")}>
              All Cards ({flashcards.length})
            </button>
          </div>

          {reviewQueue.length === 0 ? (
            <Card className="text-center py-12">
              <Brain size={40} className="text-white/10 mx-auto mb-3" />
              <p className="text-white/60 font-medium mb-1">
                {reviewMode === "due" ? "No cards due for review!" : "No flashcards yet"}
              </p>
              <p className="text-xs text-white/30 mb-4">
                {reviewMode === "due" ? "Switch to 'All Cards' to review early" : "Create cards in the Create tab"}
              </p>
              {reviewMode === "due" && dueCards.length === 0 && flashcards.length > 0 && (
                <Button size="sm" onClick={() => setReviewMode("all")}>Review All Cards</Button>
              )}
            </Card>
          ) : currentIndex >= reviewQueue.length ? (
            <Card className="text-center py-12">
              <div className="text-4xl mb-3">🎉</div>
              <p className="text-lg font-bold text-white/90 mb-1">Session Complete!</p>
              <p className="text-sm text-white/50 mb-4">
                {known} known · {Object.keys(sessionResults).length - known} to practice
              </p>
              <Button onClick={resetSession}><RotateCcw size={14} /> Review Again</Button>
            </Card>
          ) : (
            <>
              {/* Progress */}
              <div className="flex items-center justify-between text-xs text-white/40 mb-1">
                <span>{currentIndex + 1} / {reviewQueue.length}</span>
                <span>{known} known · {Object.keys(sessionResults).length - known} to practice</span>
              </div>
              <Progress value={progress} className="h-1 mb-4" />

              {/* Card */}
              <div className="flex justify-center">
                <div
                  className="relative w-full max-w-lg h-64 cursor-pointer"
                  style={{ perspective: "1000px" }}
                  onClick={() => setFlipped(!flipped)}
                >
                  <motion.div
                    animate={{ rotateY: flipped ? 180 : 0 }}
                    transition={{ duration: 0.4, type: "spring", damping: 15 }}
                    style={{ transformStyle: "preserve-3d" }}
                    className="relative w-full h-full"
                  >
                    {/* Front */}
                    <div className="absolute inset-0 glass rounded-2xl flex flex-col items-center justify-center p-8 backface-hidden">
                      <span className="text-xs text-white/30 uppercase tracking-wider mb-4">Question</span>
                      <p className="text-lg font-medium text-white/90 text-center leading-relaxed">{current.front}</p>
                      <p className="text-xs text-white/30 mt-4">Click to reveal answer</p>
                    </div>
                    {/* Back */}
                    <div className="absolute inset-0 glass rounded-2xl flex flex-col items-center justify-center p-8 backface-hidden" style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
                      <span className="text-xs text-white/30 uppercase tracking-wider mb-4">Answer</span>
                      <p className="text-sm text-white/80 text-center leading-relaxed">{current.back}</p>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Rating buttons */}
              {flipped ? (
                <div className="flex items-center justify-center gap-3 mt-4">
                  <button onClick={() => handleRate("again")} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all text-sm font-medium">
                    <X size={14} /> Again
                  </button>
                  <button onClick={() => handleRate("unsure")} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 hover:bg-yellow-500/20 transition-all text-sm font-medium">
                    ~ Unsure
                  </button>
                  <button onClick={() => handleRate("know")} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all text-sm font-medium">
                    <Check size={14} /> Know It
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-4 mt-4">
                  <button onClick={prev} disabled={currentIndex === 0} className="p-2 rounded-lg hover:bg-white/[0.06] text-white/30 hover:text-white/70 transition-colors disabled:opacity-30">
                    <ChevronLeft size={18} />
                  </button>
                  <span className="text-xs text-white/30">Flip card to rate</span>
                  <button onClick={next} disabled={currentIndex >= reviewQueue.length - 1} className="p-2 rounded-lg hover:bg-white/[0.06] text-white/30 hover:text-white/70 transition-colors disabled:opacity-30">
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </>
          )}
        </motion.div>
      )}

      {activeTab === "all" && (
        <motion.div {...fadeUp}>
          {filteredAll.length === 0 ? (
            <Card className="text-center py-12">
              <p className="text-white/40">No flashcards yet</p>
              <Button size="sm" className="mt-3" onClick={() => setActiveTab("create")}><Plus size={13} /> Create Card</Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredAll.map(card => {
                const course = courses.find(c => c.id === card.courseId);
                return (
                  <div key={card.id} className="glass-card rounded-xl p-4 group">
                    <div className="flex items-start justify-between mb-2">
                      <p className="text-sm font-medium text-white/85 flex-1">{card.front}</p>
                      <button onClick={() => handleDelete(card)} className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-all ml-2">
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <p className="text-xs text-white/40 line-clamp-2">{card.back}</p>
                    <div className="flex items-center gap-2 mt-3">
                      {course && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ backgroundColor: course.color + "20", color: course.color }}>{course.code}</span>}
                      <span className={cn("text-[10px] font-medium", difficultyColors[card.difficulty])}>
                        {difficultyLabels[card.difficulty]}
                      </span>
                      <span className="text-[10px] text-white/25">{card.reviewCount} reviews</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      {activeTab === "create" && (
        <motion.div {...fadeUp}>
          <Card>
            <CardHeader><CardTitle>Create Flashcard</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-3">
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Course</label>
                  <select className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none" value={newCard.courseId} onChange={e => setNewCard(p => ({ ...p, courseId: e.target.value }))}>
                    <option value="">No course</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Front (Question) *</label>
                  <textarea className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none focus:border-indigo-500/50 resize-none" rows={3} placeholder="What is Big-O notation?" value={newCard.front} onChange={e => setNewCard(p => ({ ...p, front: e.target.value }))} required />
                </div>
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Back (Answer) *</label>
                  <textarea className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none focus:border-indigo-500/50 resize-none" rows={3} placeholder="A mathematical notation for algorithm complexity..." value={newCard.back} onChange={e => setNewCard(p => ({ ...p, back: e.target.value }))} required />
                </div>
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Tags</label>
                  <Input placeholder="algorithms, week3" value={newCard.tags} onChange={e => setNewCard(p => ({ ...p, tags: e.target.value }))} />
                </div>
                <Button type="submit" className="w-full" disabled={saving || !newCard.front || !newCard.back}>
                  {saving ? "Creating..." : "Create Flashcard"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {activeTab === "ai" && (
        <motion.div {...fadeUp} className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-purple-400" />
                <CardTitle>AI Flashcard Generator</CardTitle>
              </div>
              <Badge variant="purple" className="text-[10px]">GPT-4o mini</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Course (optional)</label>
                  <select
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                    value={aiCourseId}
                    onChange={e => setAiCourseId(e.target.value)}
                  >
                    <option value="">No course</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Generate from note</label>
                  <select
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                    value={aiNoteId}
                    onChange={e => handleNoteSelect(e.target.value)}
                  >
                    <option value="">Select a note…</option>
                    {notes.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs text-white/50 mb-1 block">Content to generate from *</label>
                <textarea
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm placeholder:text-white/25 focus:outline-none focus:border-indigo-500/50 resize-none font-mono"
                  rows={7}
                  placeholder="Paste your lecture notes, textbook excerpts, or any study material here…"
                  value={aiText}
                  onChange={e => setAiText(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-3">
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Cards to generate</label>
                  <div className="flex items-center gap-2">
                    {[5, 8, 10, 15].map(n => (
                      <button
                        key={n}
                        onClick={() => setAiCount(n)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                          aiCount === n
                            ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                            : "bg-white/[0.04] text-white/40 hover:text-white/70 border border-white/[0.06]"
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <Button
                  className="flex-1 mt-4"
                  onClick={handleAIGenerate}
                  disabled={aiGenerating || !aiText.trim()}
                >
                  {aiGenerating ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Generating…
                    </>
                  ) : (
                    <><Sparkles size={14} /> Generate {aiCount} Flashcards</>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Preview of generated cards */}
          <AnimatePresence>
            {aiGenerated.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white/80">
                    {aiGenerated.length} cards generated — review before saving
                  </p>
                  <button
                    onClick={() => setAiGenerated([])}
                    className="text-xs text-white/30 hover:text-white/60 transition-colors"
                  >
                    Clear all
                  </button>
                </div>

                <div className="space-y-2">
                  {aiGenerated.map((card, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="glass-card rounded-xl p-3.5 group"
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-xs text-white/25 font-mono mt-0.5 w-5 flex-shrink-0">{i + 1}.</span>
                        <div className="flex-1 grid grid-cols-2 gap-3 min-w-0">
                          <div>
                            <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">Question</p>
                            <p className="text-sm text-white/80 leading-relaxed">{card.front}</p>
                          </div>
                          <div>
                            <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">Answer</p>
                            <p className="text-xs text-white/55 leading-relaxed">{card.back}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setAiGenerated(prev => prev.filter((_, j) => j !== i))}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-all flex-shrink-0"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>

                <Button
                  className="w-full"
                  onClick={handleAICreateAll}
                  disabled={aiCreating || aiGenerated.length === 0}
                >
                  {aiCreating ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Creating cards…
                    </>
                  ) : (
                    <><Check size={14} /> Create All {aiGenerated.length} Flashcards</>
                  )}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}

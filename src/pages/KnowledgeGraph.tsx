import { useMemo, useCallback, useState } from "react";
import { motion } from "framer-motion";
import ReactFlow, {
  Background, Controls, MiniMap, useNodesState, useEdgesState,
  addEdge, MarkerType, BackgroundVariant
} from "reactflow";
import type { Connection } from "reactflow";
import "reactflow/dist/style.css";
import { GitBranch, BookOpen, Tag, StickyNote, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCourses } from "@/hooks/useCourses";
import { useFlashcards } from "@/hooks/useFlashcards";
import { useNotes } from "@/hooks/useNotes";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

const nodeColors = {
  course: { bg: "rgba(99,102,241,0.15)", border: "rgba(99,102,241,0.5)", text: "#818cf8" },
  concept: { bg: "rgba(139,92,246,0.1)", border: "rgba(139,92,246,0.4)", text: "#a78bfa" },
  note: { bg: "rgba(236,72,153,0.1)", border: "rgba(236,72,153,0.4)", text: "#f472b6" },
  tag: { bg: "rgba(20,184,166,0.1)", border: "rgba(20,184,166,0.4)", text: "#2dd4bf" },
};

const nodeStyle = (type: keyof typeof nodeColors) => ({
  background: nodeColors[type].bg,
  border: `1px solid ${nodeColors[type].border}`,
  color: nodeColors[type].text,
  borderRadius: "10px",
  padding: "8px 14px",
  fontSize: "12px",
  fontWeight: "500",
  cursor: "pointer",
  userSelect: "none" as const,
});

const demoNodes = [
  { id: "demo-c1", position: { x: 80, y: 120 }, data: { label: "Your Course", type: "course" }, style: nodeStyle("course") },
  { id: "demo-c2", position: { x: 80, y: 260 }, data: { label: "Another Course", type: "course" }, style: nodeStyle("course") },
  { id: "demo-t1", position: { x: 320, y: 60 }, data: { label: "add flashcards", type: "concept" }, style: nodeStyle("concept") },
  { id: "demo-t2", position: { x: 320, y: 180 }, data: { label: "to see concepts", type: "concept" }, style: nodeStyle("concept") },
  { id: "demo-t3", position: { x: 320, y: 300 }, data: { label: "appear here", type: "concept" }, style: nodeStyle("concept") },
  { id: "demo-n1", position: { x: 560, y: 130 }, data: { label: "your notes", type: "note" }, style: nodeStyle("note") },
  { id: "demo-n2", position: { x: 560, y: 250 }, data: { label: "link to courses", type: "note" }, style: nodeStyle("note") },
];

const demoEdgeStyle = { stroke: "rgba(99,102,241,0.3)", strokeWidth: 1.5, strokeDasharray: "5 5" };
const demoEdges = [
  { id: "de1", source: "demo-c1", target: "demo-t1", style: demoEdgeStyle },
  { id: "de2", source: "demo-c1", target: "demo-t2", style: demoEdgeStyle },
  { id: "de3", source: "demo-c2", target: "demo-t2", style: demoEdgeStyle },
  { id: "de4", source: "demo-c2", target: "demo-t3", style: demoEdgeStyle },
  { id: "de5", source: "demo-c1", target: "demo-n1", style: { ...demoEdgeStyle, stroke: "rgba(236,72,153,0.3)" } },
  { id: "de6", source: "demo-c2", target: "demo-n2", style: { ...demoEdgeStyle, stroke: "rgba(236,72,153,0.3)" } },
];

function buildGraph(
  courses: ReturnType<typeof useCourses>["courses"],
  flashcards: ReturnType<typeof useFlashcards>["flashcards"],
  notes: ReturnType<typeof useNotes>["notes"]
) {
  if (courses.length === 0 && flashcards.length === 0 && notes.length === 0) {
    return { nodes: demoNodes, edges: demoEdges, isEmpty: true };
  }

  const nodes: any[] = [];
  const edges: any[] = [];
  const edgeSet = new Set<string>();

  // Course nodes — left column, colored by course color
  courses.forEach((course, i) => {
    nodes.push({
      id: `c-${course.id}`,
      position: { x: 80, y: 80 + i * 130 },
      data: { label: course.code, type: "course", course },
      style: {
        background: course.color + "22",
        border: `1px solid ${course.color}55`,
        color: course.color,
        borderRadius: "10px",
        padding: "8px 16px",
        fontSize: "13px",
        fontWeight: "600",
        cursor: "pointer",
      },
    });
  });

  // Concept nodes from flashcard tags — middle column
  const tagToCourses = new Map<string, Set<string>>();
  const tagToCount = new Map<string, number>();

  flashcards.forEach(f => {
    (f.tags || []).forEach(rawTag => {
      const tag = rawTag.toLowerCase().trim();
      if (!tag) return;
      if (!tagToCourses.has(tag)) tagToCourses.set(tag, new Set());
      if (f.courseId) tagToCourses.get(tag)!.add(f.courseId);
      tagToCount.set(tag, (tagToCount.get(tag) || 0) + 1);
    });
  });

  const sortedTags = [...tagToCourses.keys()]
    .sort((a, b) => (tagToCount.get(b) || 0) - (tagToCount.get(a) || 0))
    .slice(0, 16);

  sortedTags.forEach((tag, i) => {
    const tagId = `t-${tag}`;
    nodes.push({
      id: tagId,
      position: { x: 330, y: 60 + i * 85 },
      data: { label: tag, type: "concept", tag, count: tagToCount.get(tag) || 0 },
      style: nodeStyle("concept"),
    });

    tagToCourses.get(tag)!.forEach(courseId => {
      const eId = `e-c${courseId}-t${tag}`;
      if (!edgeSet.has(eId)) {
        edgeSet.add(eId);
        const course = courses.find(c => c.id === courseId);
        edges.push({
          id: eId,
          source: `c-${courseId}`,
          target: tagId,
          style: {
            stroke: course ? course.color + "55" : "rgba(139,92,246,0.35)",
            strokeWidth: 1.5,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: course ? course.color + "55" : "rgba(139,92,246,0.35)",
          },
        });
      }
    });
  });

  // Note nodes — right column (pinned first, max 10)
  const shownNotes = [...notes]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
    .slice(0, 10);

  shownNotes.forEach((note, i) => {
    const noteId = `n-${note.id}`;
    const label = note.title.length > 20 ? note.title.slice(0, 20) + "…" : note.title;
    nodes.push({
      id: noteId,
      position: { x: 590, y: 60 + i * 75 },
      data: { label, type: "note", note },
      style: nodeStyle("note"),
    });

    if (note.courseId) {
      const eId = `e-c${note.courseId}-n${note.id}`;
      if (!edgeSet.has(eId)) {
        edgeSet.add(eId);
        edges.push({
          id: eId,
          source: `c-${note.courseId}`,
          target: noteId,
          style: { stroke: "rgba(236,72,153,0.28)", strokeWidth: 1, strokeDasharray: "4 2" },
        });
      }
    }
  });

  return { nodes, edges, isEmpty: false };
}

// Separate component so useNodesState re-initialises when key changes
function ReactFlowCanvas({
  nodes: init,
  edges: initEdges,
  onNodeClick,
}: {
  nodes: any[];
  edges: any[];
  onNodeClick: (node: any) => void;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState(init);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initEdges);
  const onConnect = useCallback(
    (params: Connection) => setEdges(eds => addEdge(params, eds)),
    [setEdges]
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onNodeClick={(_, node) => onNodeClick(node)}
      fitView
      attributionPosition="bottom-right"
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="rgba(255,255,255,0.04)" />
      <Controls
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "10px",
        }}
      />
      <MiniMap
        style={{ background: "rgba(8,10,18,0.9)", border: "1px solid rgba(255,255,255,0.08)" }}
        nodeColor={() => "rgba(99,102,241,0.4)"}
      />
    </ReactFlow>
  );
}

export function KnowledgeGraphPage() {
  const { courses } = useCourses();
  const { flashcards } = useFlashcards();
  const { notes } = useNotes();
  const [selectedNode, setSelectedNode] = useState<any>(null);

  const { nodes: builtNodes, edges: builtEdges, isEmpty } = useMemo(
    () => buildGraph(courses, flashcards, notes),
    [courses, flashcards, notes]
  );

  // Key changes when node IDs change → ReactFlowCanvas remounts with fresh positions
  const graphKey = useMemo(
    () => builtNodes.map(n => n.id).join("|"),
    [builtNodes]
  );

  const uniqueConceptCount = useMemo(
    () => new Set(flashcards.flatMap(f => f.tags || [])).size,
    [flashcards]
  );

  const selectedInfo = selectedNode?.data;

  return (
    <div className="p-6 space-y-4 max-w-[1600px]">
      <motion.div {...fadeUp} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white/95">Knowledge Graph</h1>
          <p className="text-sm text-white/40 mt-0.5">Concept relationships across your courses</p>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          {/* Live stats */}
          <div className="flex items-center gap-4 text-xs text-white/50">
            <span className="flex items-center gap-1.5">
              <BookOpen size={12} className="text-indigo-400" />
              {courses.length} course{courses.length !== 1 ? "s" : ""}
            </span>
            <span className="flex items-center gap-1.5">
              <Tag size={12} className="text-purple-400" />
              {uniqueConceptCount} concept{uniqueConceptCount !== 1 ? "s" : ""}
            </span>
            <span className="flex items-center gap-1.5">
              <StickyNote size={12} className="text-pink-400" />
              {notes.length} note{notes.length !== 1 ? "s" : ""}
            </span>
          </div>
          {/* Legend */}
          <div className="flex items-center gap-3">
            {(["course", "concept", "note"] as const).map(type => (
              <div key={type} className="flex items-center gap-1.5 text-[11px]" style={{ color: nodeColors[type].text }}>
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: nodeColors[type].border }} />
                {type}
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {isEmpty && (
        <motion.div {...fadeUp} className="flex items-center gap-3 px-4 py-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
          <Info size={15} className="text-indigo-400 flex-shrink-0" />
          <p className="text-sm text-white/60">
            Add courses, flashcards with tags, and notes to see your knowledge graph populate with real data.
            The graph below shows a preview.
          </p>
        </motion.div>
      )}

      <motion.div {...fadeUp} className="h-[72vh] glass rounded-2xl overflow-hidden relative">
        <ReactFlowCanvas
          key={graphKey}
          nodes={builtNodes}
          edges={builtEdges}
          onNodeClick={setSelectedNode}
        />
      </motion.div>

      {selectedNode && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-6 right-6 glass rounded-2xl p-4 w-72 shadow-xl z-10 border border-white/[0.08]"
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              {selectedInfo?.type === "course" && <BookOpen size={14} className="text-indigo-400" />}
              {selectedInfo?.type === "concept" && <Tag size={14} className="text-purple-400" />}
              {selectedInfo?.type === "note" && <StickyNote size={14} className="text-pink-400" />}
              <p className="text-sm font-semibold text-white/90">
                {selectedInfo?.type === "course" && selectedInfo?.course
                  ? selectedInfo.course.name || selectedInfo.label
                  : selectedInfo?.label}
              </p>
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="text-white/30 hover:text-white/70 transition-colors text-lg leading-none ml-2"
            >
              ×
            </button>
          </div>

          {selectedInfo?.type === "course" && selectedInfo?.course && (
            <div className="space-y-1.5 text-xs text-white/50">
              <p>Code: <span className="text-white/70">{selectedInfo.course.code}</span></p>
              <p>Credits: <span className="text-white/70">{selectedInfo.course.credits}</span></p>
              {selectedInfo.course.currentMark !== undefined && (
                <p>Mark: <span className="text-white/70">{selectedInfo.course.currentMark}%</span></p>
              )}
            </div>
          )}
          {selectedInfo?.type === "concept" && (
            <div className="space-y-1.5 text-xs text-white/50">
              <p>Tag: <span className="text-purple-400 font-medium">#{selectedInfo.tag}</span></p>
              <p>{selectedInfo.count} flashcard{selectedInfo.count !== 1 ? "s" : ""} with this tag</p>
            </div>
          )}
          {selectedInfo?.type === "note" && selectedInfo?.note && (
            <div className="space-y-1.5 text-xs text-white/50">
              {selectedInfo.note.pinned && <p className="text-yellow-400">📌 Pinned</p>}
              {selectedInfo.note.content && (
                <p className="line-clamp-3 text-white/40 leading-relaxed">
                  {selectedInfo.note.content.replace(/[#*`>]/g, "").substring(0, 120)}
                </p>
              )}
              {selectedInfo.note.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedInfo.note.tags.slice(0, 4).map((t: string) => (
                    <span key={t} className="px-1.5 py-0.5 rounded bg-white/[0.06] text-white/40">{t}</span>
                  ))}
                </div>
              )}
            </div>
          )}

          {!selectedInfo?.type?.includes("demo") && (
            <p className="text-[10px] text-white/20 mt-3 pt-3 border-t border-white/[0.06]">
              Drag nodes to rearrange · Connect by dragging from a handle
            </p>
          )}
        </motion.div>
      )}
    </div>
  );
}

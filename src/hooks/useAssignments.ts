import { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy, Timestamp } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { Assignment } from "@/types";

function tsToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  return String(val);
}

function fromFirestore(id: string, data: Record<string, unknown>): Assignment {
  return {
    id,
    courseId: data.courseId as string,
    courseName: data.courseName as string,
    courseCode: data.courseCode as string,
    courseColor: data.courseColor as string,
    title: data.title as string,
    description: data.description as string,
    dueDate: tsToISO(data.dueDate),
    weighting: data.weighting as number,
    wordCount: data.wordCount as number | undefined,
    status: data.status as Assignment["status"],
    mark: data.mark as number | undefined,
    maxMark: data.maxMark as number,
    type: data.type as Assignment["type"],
    rubric: (data.rubric as Assignment["rubric"]) || [],
    files: [],
    checklist: (data.checklist as Assignment["checklist"]) || [],
    healthScore: data.healthScore as number | undefined,
    feedback: data.feedback as string | undefined,
    submittedDate: data.submittedDate ? tsToISO(data.submittedDate) : undefined,
  };
}

export function useAssignments(courseId?: string) {
  const { currentUser } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) { setAssignments([]); setLoading(false); return; }
    const q = query(
      collection(db, "users", currentUser.uid, "assignments"),
      orderBy("dueDate", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      let all = snap.docs.map(d => fromFirestore(d.id, d.data() as Record<string, unknown>));
      if (courseId) all = all.filter(a => a.courseId === courseId);
      setAssignments(all);
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [currentUser, courseId]);

  return { assignments, loading };
}

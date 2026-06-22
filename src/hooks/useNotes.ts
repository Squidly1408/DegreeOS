import { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy, Timestamp } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { Note } from "@/types";

function tsToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  return String(val);
}

function fromFirestore(id: string, data: Record<string, unknown>): Note {
  return {
    id,
    courseId: data.courseId as string,
    title: data.title as string,
    content: data.content as string,
    tags: (data.tags as string[]) || [],
    pinned: Boolean(data.pinned),
    createdAt: tsToISO(data.createdAt),
    updatedAt: tsToISO(data.updatedAt),
  };
}

export function useNotes(courseId?: string) {
  const { currentUser } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) { setNotes([]); setLoading(false); return; }
    const q = query(
      collection(db, "users", currentUser.uid, "notes"),
      orderBy("updatedAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      let all = snap.docs.map(d => fromFirestore(d.id, d.data() as Record<string, unknown>));
      if (courseId) all = all.filter(n => n.courseId === courseId);
      setNotes(all);
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [currentUser, courseId]);

  return { notes, loading };
}

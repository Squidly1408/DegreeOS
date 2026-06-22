import { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy, Timestamp } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { Flashcard } from "@/types";

function tsToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  return String(val);
}

function fromFirestore(id: string, data: Record<string, unknown>): Flashcard {
  return {
    id,
    courseId: data.courseId as string,
    front: data.front as string,
    back: data.back as string,
    difficulty: (data.difficulty as 1 | 2 | 3 | 4 | 5) || 3,
    nextReview: tsToISO(data.nextReview),
    reviewCount: (data.reviewCount as number) || 0,
    tags: (data.tags as string[]) || [],
  };
}

export function useFlashcards(courseId?: string) {
  const { currentUser } = useAuth();
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) { setFlashcards([]); setLoading(false); return; }
    const q = query(
      collection(db, "users", currentUser.uid, "flashcards"),
      orderBy("nextReview", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      let all = snap.docs.map(d => fromFirestore(d.id, d.data() as Record<string, unknown>));
      if (courseId) all = all.filter(f => f.courseId === courseId);
      setFlashcards(all);
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [currentUser, courseId]);

  const dueCards = flashcards.filter(f => new Date(f.nextReview) <= new Date());

  return { flashcards, dueCards, loading };
}

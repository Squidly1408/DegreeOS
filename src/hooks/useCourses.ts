import { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy, Timestamp } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { Course } from "@/types";

function fromFirestore(id: string, data: Record<string, unknown>): Course {
  return {
    id,
    code: data.code as string,
    name: data.name as string,
    semester: data.semester as string,
    color: data.color as string,
    credits: data.credits as number,
    lecturer: data.lecturer as string,
    description: data.description as string,
    progress: data.progress as number,
    currentMark: data.currentMark as number | undefined,
    weeks: (data.weeks as unknown[] || []) as Course["weeks"],
    assignments: [],
  };
}

export function useCourses() {
  const { currentUser } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) { setCourses([]); setLoading(false); return; }
    const q = query(
      collection(db, "users", currentUser.uid, "courses"),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setCourses(snap.docs.map(d => fromFirestore(d.id, d.data() as Record<string, unknown>)));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [currentUser]);

  return { courses, loading };
}

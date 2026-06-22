import { useState, useEffect, useCallback } from "react";
import { collection, getDocs, query, orderBy, Timestamp, where } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { CourseFile } from "@/types";

function tsToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  return String(val);
}

function fromFirestore(id: string, data: Record<string, unknown>): CourseFile & { storageUrl?: string } {
  return {
    id,
    name: data.name as string,
    type: data.type as string,
    size: data.size as number,
    url: data.downloadUrl as string,
    uploadedAt: tsToISO(data.uploadedAt),
    category: data.category as CourseFile["category"],
    courseId: data.courseId as string | undefined,
    weekNumber: data.weekNumber as number | undefined,
    tags: (data.tags as string[]) || [],
    annotations: (data.annotations as number) || 0,
    storageUrl: data.storageUrl as string | undefined,
  };
}

export function useFiles(courseId?: string) {
  const { currentUser } = useAuth();
  const [files, setFiles] = useState<(CourseFile & { storageUrl?: string })[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFiles = useCallback(async () => {
    if (!currentUser) { setFiles([]); setLoading(false); return; }
    setLoading(true);
    const q = query(
      collection(db, "users", currentUser.uid, "files"),
      orderBy("uploadedAt", "desc")
    );
    const snap = await getDocs(q);
    let all = snap.docs.map(d => fromFirestore(d.id, d.data() as Record<string, unknown>));
    if (courseId) all = all.filter(f => f.courseId === courseId);
    setFiles(all);
    setLoading(false);
  }, [currentUser, courseId]);

  useEffect(() => { fetchFiles(); }, [fetchFiles]);

  return { files, loading, refetch: fetchFiles };
}

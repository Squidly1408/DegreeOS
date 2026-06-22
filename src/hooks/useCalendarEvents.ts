import { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy, Timestamp } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { CalendarEvent } from "@/types";

function tsToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  return String(val);
}

function fromFirestore(id: string, data: Record<string, unknown>): CalendarEvent {
  return {
    id,
    title: data.title as string,
    start: tsToISO(data.start),
    end: data.end ? tsToISO(data.end) : undefined,
    allDay: Boolean(data.allDay),
    color: data.color as string | undefined,
    type: data.type as CalendarEvent["type"],
    courseId: data.courseId as string | undefined,
  };
}

export function useCalendarEvents() {
  const { currentUser } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) { setEvents([]); setLoading(false); return; }
    const q = query(
      collection(db, "users", currentUser.uid, "calendarEvents"),
      orderBy("start", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setEvents(snap.docs.map(d => fromFirestore(d.id, d.data() as Record<string, unknown>)));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [currentUser]);

  return { events, loading };
}

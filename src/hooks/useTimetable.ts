import { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { TimetableSlot } from "@/types";

export function useTimetable() {
  const { currentUser } = useAuth();
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) { setSlots([]); setLoading(false); return; }
    const q = query(
      collection(db, "users", currentUser.uid, "timetable"),
      orderBy("dayOfWeek"),
    );
    const unsub = onSnapshot(q,
      snap => {
        setSlots(snap.docs.map(d => ({ id: d.id, ...d.data() } as TimetableSlot)));
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [currentUser]);

  return { slots, loading };
}

import { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy, Timestamp } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { Notification } from "@/types";

function tsToISO(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  return String(val);
}

function fromFirestore(id: string, data: Record<string, unknown>): Notification {
  return {
    id,
    type: data.type as Notification["type"],
    title: data.title as string,
    message: data.message as string,
    timestamp: tsToISO(data.timestamp),
    read: Boolean(data.read),
    link: data.link as string | undefined,
  };
}

export function useNotifications() {
  const { currentUser } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) { setNotifications([]); setLoading(false); return; }
    const q = query(
      collection(db, "users", currentUser.uid, "notifications"),
      orderBy("timestamp", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setNotifications(snap.docs.map(d => fromFirestore(d.id, d.data() as Record<string, unknown>)));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [currentUser]);

  const unreadCount = notifications.filter(n => !n.read).length;

  return { notifications, unreadCount, loading };
}

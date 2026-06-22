import {
  collection, doc, addDoc, updateDoc, writeBatch, serverTimestamp, getDocs
} from "firebase/firestore";
import { db } from "@/config/firebase";
import type { Notification } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "notifications");

export async function markAsRead(uid: string, notifId: string) {
  await updateDoc(doc(db, "users", uid, "notifications", notifId), { read: true });
}

export async function markAllAsRead(uid: string) {
  const snap = await getDocs(ref(uid));
  const batch = writeBatch(db);
  snap.docs.forEach(d => {
    if (!d.data().read) batch.update(d.ref, { read: true });
  });
  await batch.commit();
}

export async function createNotification(uid: string, data: Omit<Notification, "id" | "timestamp" | "read">) {
  await addDoc(ref(uid), {
    ...data,
    read: false,
    timestamp: serverTimestamp(),
  });
}

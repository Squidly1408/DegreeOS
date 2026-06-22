import {
  collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp
} from "firebase/firestore";
import { db } from "@/config/firebase";
import type { TimetableSlot } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "timetable");

export async function createSlot(uid: string, data: Omit<TimetableSlot, "id">) {
  const docRef = await addDoc(ref(uid), { ...data, createdAt: serverTimestamp() });
  return { id: docRef.id, ...data };
}

export async function updateSlot(uid: string, slotId: string, data: Partial<TimetableSlot>) {
  await updateDoc(doc(db, "users", uid, "timetable", slotId), data);
}

export async function deleteSlot(uid: string, slotId: string) {
  await deleteDoc(doc(db, "users", uid, "timetable", slotId));
}

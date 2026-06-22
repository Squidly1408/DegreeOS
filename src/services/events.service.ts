import {
  collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp
} from "firebase/firestore";
import { db } from "@/config/firebase";
import type { CalendarEvent } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "calendarEvents");

export async function createEvent(uid: string, data: Omit<CalendarEvent, "id">) {
  const docRef = await addDoc(ref(uid), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateEvent(uid: string, eventId: string, data: Partial<CalendarEvent>) {
  await updateDoc(doc(db, "users", uid, "calendarEvents", eventId), data);
}

export async function deleteEvent(uid: string, eventId: string) {
  await deleteDoc(doc(db, "users", uid, "calendarEvents", eventId));
}

import {
  collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp
} from "firebase/firestore";
import { db } from "@/config/firebase";
import type { Note } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "notes");

export async function createNote(uid: string, data: Omit<Note, "id" | "createdAt" | "updatedAt">) {
  const now = new Date().toISOString();
  const docRef = await addDoc(ref(uid), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: docRef.id, ...data, createdAt: now, updatedAt: now };
}

export async function updateNote(uid: string, noteId: string, data: Partial<Note>) {
  await updateDoc(doc(db, "users", uid, "notes", noteId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteNote(uid: string, noteId: string) {
  await deleteDoc(doc(db, "users", uid, "notes", noteId));
}

export async function togglePin(uid: string, noteId: string, pinned: boolean) {
  await updateDoc(doc(db, "users", uid, "notes", noteId), {
    pinned,
    updatedAt: serverTimestamp(),
  });
}

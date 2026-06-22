import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  serverTimestamp, Timestamp
} from "firebase/firestore";
import { db } from "@/config/firebase";
import type { Course } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "courses");

export async function createCourse(uid: string, data: Omit<Course, "id" | "weeks" | "assignments">) {
  const docRef = await addDoc(ref(uid), {
    ...data,
    weeks: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateCourse(uid: string, courseId: string, data: Partial<Course>) {
  await updateDoc(doc(db, "users", uid, "courses", courseId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCourse(uid: string, courseId: string) {
  await deleteDoc(doc(db, "users", uid, "courses", courseId));
}

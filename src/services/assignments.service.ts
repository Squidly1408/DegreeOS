import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  serverTimestamp, arrayUnion, arrayRemove
} from "firebase/firestore";
import { db } from "@/config/firebase";
import type { Assignment, ChecklistItem, RubricCriterion } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "assignments");

export async function createAssignment(uid: string, data: Omit<Assignment, "id">) {
  const docRef = await addDoc(ref(uid), {
    ...data,
    files: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateAssignment(uid: string, assignmentId: string, data: Partial<Assignment>) {
  await updateDoc(doc(db, "users", uid, "assignments", assignmentId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteAssignment(uid: string, assignmentId: string) {
  await deleteDoc(doc(db, "users", uid, "assignments", assignmentId));
}

export async function toggleChecklistItem(
  uid: string,
  assignmentId: string,
  checklist: ChecklistItem[],
  itemId: string
) {
  const updated = checklist.map(item =>
    item.id === itemId ? { ...item, completed: !item.completed } : item
  );
  await updateDoc(doc(db, "users", uid, "assignments", assignmentId), {
    checklist: updated,
    updatedAt: serverTimestamp(),
  });
  return updated;
}

export async function updateRubric(
  uid: string,
  assignmentId: string,
  rubric: RubricCriterion[]
) {
  await updateDoc(doc(db, "users", uid, "assignments", assignmentId), {
    rubric,
    updatedAt: serverTimestamp(),
  });
}

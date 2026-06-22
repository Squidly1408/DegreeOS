import { doc, updateDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/config/firebase";
import type { UserProfile } from "@/types";

export async function updateUserProfile(uid: string, data: Partial<UserProfile>) {
  await updateDoc(doc(db, "users", uid), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function saveKnowledgeGraph(uid: string, nodes: unknown[], edges: unknown[]) {
  await setDoc(doc(db, "users", uid, "knowledgeGraph", "data"), {
    nodes,
    edges,
    updatedAt: serverTimestamp(),
  });
}

import {
  collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp
} from "firebase/firestore";
import { db } from "@/config/firebase";
import type { Flashcard } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "flashcards");

export async function createFlashcard(uid: string, data: Omit<Flashcard, "id" | "reviewCount" | "nextReview">) {
  const docRef = await addDoc(ref(uid), {
    ...data,
    reviewCount: 0,
    nextReview: new Date().toISOString(),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateFlashcard(uid: string, cardId: string, data: Partial<Flashcard>) {
  await updateDoc(doc(db, "users", uid, "flashcards", cardId), data);
}

export async function deleteFlashcard(uid: string, cardId: string) {
  await deleteDoc(doc(db, "users", uid, "flashcards", cardId));
}

export type ReviewRating = "know" | "unsure" | "again";

export async function recordReview(uid: string, card: Flashcard, rating: ReviewRating) {
  const now = new Date();
  let intervalDays: number;
  let newDifficulty = card.difficulty;

  if (rating === "know") {
    intervalDays = card.reviewCount === 0 ? 1 : Math.round((card.reviewCount + 1) * 1.5 * (6 - card.difficulty));
    newDifficulty = Math.max(1, card.difficulty - 1) as 1 | 2 | 3 | 4 | 5;
  } else if (rating === "unsure") {
    intervalDays = 1;
  } else {
    intervalDays = 0;
    newDifficulty = Math.min(5, card.difficulty + 1) as 1 | 2 | 3 | 4 | 5;
  }

  const nextReview = new Date(now.getTime() + intervalDays * 86400000);

  await updateDoc(doc(db, "users", uid, "flashcards", card.id), {
    reviewCount: card.reviewCount + 1,
    difficulty: newDifficulty,
    nextReview: nextReview.toISOString(),
  });

  return nextReview.toISOString();
}

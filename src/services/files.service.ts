import {
  collection, doc, addDoc, deleteDoc, serverTimestamp
} from "firebase/firestore";
import {
  ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject
} from "firebase/storage";
import { db, storage } from "@/config/firebase";
import type { CourseFile, FileCategory } from "@/types";

const ref = (uid: string) => collection(db, "users", uid, "files");

export interface UploadProgress {
  progress: number;
  downloadUrl?: string;
  fileId?: string;
}

export async function uploadFile(
  uid: string,
  file: File,
  meta: {
    courseId?: string;
    category: FileCategory;
    weekNumber?: number;
    tags?: string[];
    assignmentId?: string;
  },
  onProgress?: (p: number) => void
): Promise<CourseFile> {
  const path = `users/${uid}/files/${Date.now()}_${file.name}`;
  const sRef = storageRef(storage, path);
  const task = uploadBytesResumable(sRef, file);

  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (snap) => onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      resolve
    );
  });

  const downloadUrl = await getDownloadURL(task.snapshot.ref);

  const docData = {
    name: file.name,
    type: file.name.split(".").pop()?.toLowerCase() || "file",
    size: file.size,
    storageUrl: path,
    downloadUrl,
    category: meta.category,
    courseId: meta.courseId || null,
    assignmentId: meta.assignmentId || null,
    weekNumber: meta.weekNumber || null,
    tags: meta.tags || [],
    annotations: 0,
    uploadedAt: serverTimestamp(),
  };

  const docRef = await addDoc(ref(uid), docData);

  return {
    id: docRef.id,
    name: file.name,
    type: file.name.split(".").pop()?.toLowerCase() || "file",
    size: file.size,
    url: downloadUrl,
    uploadedAt: new Date().toISOString(),
    category: meta.category,
    courseId: meta.courseId,
    weekNumber: meta.weekNumber,
    tags: meta.tags || [],
    annotations: 0,
  };
}

export async function deleteFile(uid: string, fileId: string, storageUrl: string) {
  await deleteDoc(doc(db, "users", uid, "files", fileId));
  try {
    await deleteObject(storageRef(storage, storageUrl));
  } catch {}
}

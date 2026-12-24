"use client";

import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase-client";

export interface UploadedStorageFile {
  storagePath: string;
  downloadUrl: string;
}

/**
 * Uploads a validated media file to Firebase Storage under the tenant's
 * isolated path (`organizations/{orgId}/media/{fileName}`), matching `packages/db/storage.rules`.
 */
export async function uploadTenantMediaFile(
  file: File,
  orgId: string
): Promise<UploadedStorageFile> {
  const storage = getFirebaseStorage();
  if (!storage) {
    throw new Error("Firebase Storage is not initialized. Check apps/web/.env.local.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `organizations/${orgId}/media/${Date.now()}-${safeName}`;
  const storageRef = ref(storage, storagePath);

  const snapshot = await uploadBytes(storageRef, file, {
    contentType: file.type,
  });
  const downloadUrl = await getDownloadURL(snapshot.ref);

  return { storagePath, downloadUrl };
}

export async function deleteTenantMediaFile(storagePath: string): Promise<void> {
  const storage = getFirebaseStorage();
  if (!storage) {
    throw new Error("Firebase Storage is not initialized.");
  }
  await deleteObject(ref(storage, storagePath));
}

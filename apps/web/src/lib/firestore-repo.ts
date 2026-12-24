"use client";

import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  type Firestore,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase-client";
import type { BrandKit } from "@/lib/brand-kit-types";

function requireDb(): Firestore {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firebase Firestore is not initialized. Check apps/web/.env.local.");
  }
  return db;
}

export interface PersistedBrand {
  id: string;
  organizationId: string;
  name: string;
  industry: string;
  color: string;
  initials: string;
  createdAt: string;
}

export interface PersistedPost {
  id: string;
  organizationId: string;
  brandId: string;
  title: string;
  caption: string;
  platform: string;
  dayLabel: string;
  timeLabel: string;
  status: string;
  updatedAt: string;
}

export async function listOrgBrands(orgId: string): Promise<PersistedBrand[]> {
  const db = requireDb();
  const snap = await getDocs(collection(db, "organizations", orgId, "brands"));
  return snap.docs.map((d) => d.data() as PersistedBrand);
}

export async function saveOrgBrand(orgId: string, brand: PersistedBrand): Promise<void> {
  const db = requireDb();
  await setDoc(doc(db, "organizations", orgId, "brands", brand.id), {
    ...brand,
    organizationId: orgId,
  });
}

export async function saveBrandKit(orgId: string, brandId: string, kit: BrandKit): Promise<void> {
  const db = requireDb();
  await setDoc(doc(db, "organizations", orgId, "brands", brandId, "brandKit", "default"), {
    ...kit,
    organizationId: orgId,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveOrgPost(orgId: string, post: PersistedPost): Promise<void> {
  const db = requireDb();
  await setDoc(doc(db, "organizations", orgId, "posts", post.id), {
    ...post,
    organizationId: orgId,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteOrgPost(orgId: string, postId: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "organizations", orgId, "posts", postId));
}

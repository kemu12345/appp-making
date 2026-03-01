import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
  Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Shift, WorkerStatus, Notification, ShiftLocation, UserProfile } from "@/types";

// ─── Workers ────────────────────────────────────────────────────────────────

export async function getWorkersByOwner(ownerId: string): Promise<UserProfile[]> {
  const q = query(collection(db, "users"), where("businessId", "==", ownerId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as UserProfile);
}

// ─── Worker Status ───────────────────────────────────────────────────────────

export async function updateWorkerStatus(
  uid: string,
  data: Partial<WorkerStatus>
): Promise<void> {
  await setDoc(doc(db, "workerStatus", uid), data, { merge: true });
}

export function subscribeWorkerStatuses(
  ownerId: string,
  workerIds: string[],
  callback: (statuses: WorkerStatus[]) => void
): Unsubscribe {
  if (workerIds.length === 0) {
    callback([]);
    return () => {};
  }
  const q = query(collection(db, "workerStatus"), where("uid", "in", workerIds));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => d.data() as WorkerStatus));
  });
}

export function subscribeWorkerStatus(
  uid: string,
  callback: (status: WorkerStatus | null) => void
): Unsubscribe {
  return onSnapshot(doc(db, "workerStatus", uid), (snap) => {
    callback(snap.exists() ? (snap.data() as WorkerStatus) : null);
  });
}

// ─── Shifts ──────────────────────────────────────────────────────────────────

export async function createShift(shift: Omit<Shift, "id" | "createdAt">): Promise<Shift> {
  const ref = doc(collection(db, "shifts"));
  const newShift: Shift = {
    ...shift,
    id: ref.id,
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, newShift);
  return newShift;
}

export async function getShiftsByWorker(workerId: string): Promise<Shift[]> {
  const q = query(
    collection(db, "shifts"),
    where("workerId", "==", workerId),
    orderBy("scheduledDate", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as Shift);
}

export async function getShiftsByOwner(ownerId: string): Promise<Shift[]> {
  const q = query(
    collection(db, "shifts"),
    where("ownerId", "==", ownerId),
    orderBy("scheduledDate", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as Shift);
}

export async function getActiveShiftForWorker(workerId: string): Promise<Shift | null> {
  const q = query(
    collection(db, "shifts"),
    where("workerId", "==", workerId),
    where("status", "==", "active")
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return snap.docs[0].data() as Shift;
}

export async function checkIn(
  shiftId: string,
  location: ShiftLocation,
  workerId: string,
  workerName: string
): Promise<void> {
  const now = new Date().toISOString();
  await updateDoc(doc(db, "shifts", shiftId), {
    status: "active",
    checkInTime: now,
    checkInLocation: location,
  });
  await updateWorkerStatus(workerId, {
    uid: workerId,
    displayName: workerName,
    isOnShift: true,
    currentShiftId: shiftId,
    currentLocation: location,
    lastSeen: now,
  });
}

export async function checkOut(
  shiftId: string,
  location: ShiftLocation,
  workerId: string,
  workerName: string
): Promise<void> {
  const now = new Date().toISOString();
  await updateDoc(doc(db, "shifts", shiftId), {
    status: "completed",
    checkOutTime: now,
    checkOutLocation: location,
  });
  await updateWorkerStatus(workerId, {
    uid: workerId,
    displayName: workerName,
    isOnShift: false,
    currentShiftId: undefined,
    currentLocation: undefined,
    lastSeen: now,
  });
}

export async function updateWorkerLocation(
  workerId: string,
  location: ShiftLocation
): Promise<void> {
  await updateDoc(doc(db, "workerStatus", workerId), {
    currentLocation: location,
    lastSeen: location.timestamp,
  });
}

// ─── Notifications ───────────────────────────────────────────────────────────

export async function createNotification(
  notif: Omit<Notification, "id">
): Promise<void> {
  const ref = doc(collection(db, "notifications"));
  await setDoc(ref, { ...notif, id: ref.id });
}

export function subscribeNotifications(
  ownerId: string,
  callback: (notifs: Notification[]) => void
): Unsubscribe {
  const q = query(
    collection(db, "notifications"),
    where("ownerId", "==", ownerId),
    orderBy("timestamp", "desc")
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => d.data() as Notification));
  });
}

export async function markNotificationRead(notifId: string): Promise<void> {
  await updateDoc(doc(db, "notifications", notifId), { read: true });
}

export async function markAllNotificationsRead(ownerId: string): Promise<void> {
  const q = query(
    collection(db, "notifications"),
    where("ownerId", "==", ownerId),
    where("read", "==", false)
  );
  const snap = await getDocs(q);
  await Promise.all(snap.docs.map((d) => updateDoc(d.ref, { read: true })));
}

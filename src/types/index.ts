export type UserRole = "owner" | "worker";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  businessId?: string; // owner's uid for workers
}

export interface ShiftLocation {
  lat: number;
  lng: number;
  timestamp: string;
}

export interface Shift {
  id: string;
  workerId: string;
  workerName: string;
  ownerId: string;
  scheduledDate: string; // ISO date string
  scheduledStartTime: string; // HH:mm
  scheduledEndTime: string; // HH:mm
  locationName: string;
  locationLat?: number;
  locationLng?: number;
  status: "scheduled" | "active" | "completed" | "missed";
  checkInTime?: string;
  checkOutTime?: string;
  checkInLocation?: ShiftLocation;
  checkOutLocation?: ShiftLocation;
  createdAt: string;
}

export interface WorkerStatus {
  uid: string;
  displayName: string;
  email: string;
  isOnShift: boolean;
  currentShiftId?: string;
  currentLocation?: ShiftLocation;
  lastSeen?: string;
}

export interface Notification {
  id: string;
  ownerId: string;
  workerId: string;
  workerName: string;
  type: "check_in" | "check_out";
  shiftId: string;
  timestamp: string;
  read: boolean;
}

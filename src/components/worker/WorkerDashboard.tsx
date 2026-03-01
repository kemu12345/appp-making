"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Clock,
  LogOut,
  CheckCircle,
  XCircle,
  Calendar,
  History,
  User,
  Navigation,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { logOut } from "@/lib/auth";
import {
  getShiftsByWorker,
  getActiveShiftForWorker,
  checkIn,
  checkOut,
  updateWorkerLocation,
  createNotification,
} from "@/lib/db";
import type { Shift, ShiftLocation } from "@/types";
import { format, parseISO, isToday, isFuture } from "date-fns";

type Tab = "home" | "schedule" | "history";

export function WorkerDashboard() {
  const { profile } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("home");
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [activeShift, setActiveShift] = useState<Shift | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const locationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [allShifts, active] = await Promise.all([
        getShiftsByWorker(profile.uid),
        getActiveShiftForWorker(profile.uid),
      ]);
      setShifts(allShifts);
      setActiveShift(active);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Live location tracking during active shift
  useEffect(() => {
    if (activeShift && profile) {
      const sendLocation = () => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const loc: ShiftLocation = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              timestamp: new Date().toISOString(),
            };
            updateWorkerLocation(profile.uid, loc).catch(console.error);
          },
          (err) => console.warn("Location error:", err),
          { enableHighAccuracy: true }
        );
      };
      sendLocation();
      locationIntervalRef.current = setInterval(sendLocation, 30000);
    } else {
      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
        locationIntervalRef.current = null;
      }
    }
    return () => {
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
    };
  }, [activeShift, profile]);

  async function getCurrentLocation(): Promise<ShiftLocation> {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            timestamp: new Date().toISOString(),
          }),
        reject,
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  async function handleCheckIn() {
    if (!profile) return;
    // Find today's scheduled shift
    const todayShift = shifts.find(
      (s) => s.status === "scheduled" && isToday(parseISO(s.scheduledDate))
    );
    if (!todayShift) {
      alert("No scheduled shift found for today.");
      return;
    }
    setActionLoading(true);
    try {
      const location = await getCurrentLocation();
      await checkIn(todayShift.id, location, profile.uid, profile.displayName);
      // Notify owner
      await createNotification({
        ownerId: todayShift.ownerId,
        workerId: profile.uid,
        workerName: profile.displayName,
        type: "check_in",
        shiftId: todayShift.id,
        timestamp: new Date().toISOString(),
        read: false,
      });
      await loadData();
    } catch (err) {
      alert("Could not get location. Please enable GPS and try again.");
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCheckOut() {
    if (!profile || !activeShift) return;
    setActionLoading(true);
    try {
      const location = await getCurrentLocation();
      await checkOut(activeShift.id, location, profile.uid, profile.displayName);
      await createNotification({
        ownerId: activeShift.ownerId,
        workerId: profile.uid,
        workerName: profile.displayName,
        type: "check_out",
        shiftId: activeShift.id,
        timestamp: new Date().toISOString(),
        read: false,
      });
      await loadData();
    } catch (err) {
      alert("Could not get location. Please enable GPS and try again.");
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleLogout() {
    await logOut();
    router.push("/");
  }

  const todayShifts = shifts.filter((s) => isToday(parseISO(s.scheduledDate)));
  const upcomingShifts = shifts.filter(
    (s) => isFuture(parseISO(s.scheduledDate)) && !isToday(parseISO(s.scheduledDate))
  );
  const pastShifts = shifts.filter(
    (s) => s.status === "completed" || s.status === "missed"
  );

  function shiftDuration(shift: Shift): string {
    if (!shift.checkInTime || !shift.checkOutTime) return "—";
    const diff =
      new Date(shift.checkOutTime).getTime() - new Date(shift.checkInTime).getTime();
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `${h}h ${m}m`;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-4 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center">
            <MapPin size={18} className="text-white" />
          </div>
          <div>
            <p className="text-xs text-gray-400">Welcome back</p>
            <p className="text-sm font-semibold text-gray-900">{profile?.displayName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={activeShift ? "success" : "neutral"} dot={!!activeShift}>
            {activeShift ? "On Shift" : "Off Shift"}
          </Badge>
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto pb-24">
        {tab === "home" && (
          <div className="p-4 flex flex-col gap-4">
            {/* Time */}
            <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 border-0 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-blue-200 text-xs font-medium">Current Time</p>
                  <p className="text-3xl font-bold mt-1">
                    {format(currentTime, "HH:mm")}
                  </p>
                  <p className="text-blue-200 text-sm mt-0.5">
                    {format(currentTime, "EEEE, MMM d")}
                  </p>
                </div>
                <Clock size={48} className="text-blue-300/50" />
              </div>
            </Card>

            {/* Check In / Out */}
            <Card>
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Shift Control</h2>
              {activeShift ? (
                <div className="flex flex-col gap-3">
                  <div className="bg-emerald-50 rounded-xl p-3 flex items-center gap-3">
                    <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                      <Navigation size={16} className="text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-xs text-emerald-600 font-medium">Active Shift</p>
                      <p className="text-sm font-semibold text-gray-900">
                        {activeShift.locationName}
                      </p>
                      <p className="text-xs text-gray-500">
                        Started at {activeShift.checkInTime
                          ? format(parseISO(activeShift.checkInTime), "HH:mm")
                          : "—"}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="danger"
                    fullWidth
                    size="lg"
                    loading={actionLoading}
                    onClick={handleCheckOut}
                  >
                    <XCircle size={20} />
                    Check Out
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {todayShifts.filter((s) => s.status === "scheduled").length > 0 ? (
                    <>
                      <div className="bg-blue-50 rounded-xl p-3">
                        <p className="text-xs text-blue-600 font-medium">Today&apos;s Shift</p>
                        {todayShifts
                          .filter((s) => s.status === "scheduled")
                          .map((s) => (
                            <div key={s.id}>
                              <p className="text-sm font-semibold text-gray-900 mt-1">
                                {s.locationName}
                              </p>
                              <p className="text-xs text-gray-500">
                                {s.scheduledStartTime} – {s.scheduledEndTime}
                              </p>
                            </div>
                          ))}
                      </div>
                      <Button
                        variant="success"
                        fullWidth
                        size="lg"
                        loading={actionLoading}
                        onClick={handleCheckIn}
                      >
                        <CheckCircle size={20} />
                        Check In
                      </Button>
                    </>
                  ) : (
                    <div className="text-center py-6 text-gray-400">
                      <Calendar size={32} className="mx-auto mb-2 opacity-40" />
                      <p className="text-sm">No shift scheduled for today</p>
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Upcoming */}
            {upcomingShifts.length > 0 && (
              <Card>
                <h2 className="text-sm font-semibold text-gray-700 mb-3">Upcoming Shifts</h2>
                <div className="flex flex-col gap-2">
                  {upcomingShifts.slice(0, 3).map((s) => (
                    <ShiftRow key={s.id} shift={s} />
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}

        {tab === "schedule" && (
          <div className="p-4 flex flex-col gap-3">
            <h2 className="text-base font-semibold text-gray-900">My Schedule</h2>
            {loading ? (
              <LoadingSkeleton />
            ) : shifts.filter((s) => s.status === "scheduled" || s.status === "active").length === 0 ? (
              <EmptyState icon={<Calendar size={32} />} message="No upcoming shifts" />
            ) : (
              shifts
                .filter((s) => s.status === "scheduled" || s.status === "active")
                .map((s) => <ShiftCard key={s.id} shift={s} />)
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="p-4 flex flex-col gap-3">
            <h2 className="text-base font-semibold text-gray-900">Shift History</h2>
            {loading ? (
              <LoadingSkeleton />
            ) : pastShifts.length === 0 ? (
              <EmptyState icon={<History size={32} />} message="No completed shifts yet" />
            ) : (
              pastShifts.map((s) => (
                <Card key={s.id} padding="sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{s.locationName}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {format(parseISO(s.scheduledDate), "EEE, MMM d yyyy")}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {s.checkInTime ? format(parseISO(s.checkInTime), "HH:mm") : "—"} →{" "}
                        {s.checkOutTime ? format(parseISO(s.checkOutTime), "HH:mm") : "—"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant={s.status === "completed" ? "success" : "danger"}>
                        {s.status}
                      </Badge>
                      <span className="text-xs text-gray-400">{shiftDuration(s)}</span>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-gray-100 flex">
        {(
          [
            { id: "home", icon: <MapPin size={20} />, label: "Home" },
            { id: "schedule", icon: <Calendar size={20} />, label: "Schedule" },
            { id: "history", icon: <History size={20} />, label: "History" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`flex-1 flex flex-col items-center gap-1 py-3 transition-colors ${
              tab === item.id ? "text-blue-600" : "text-gray-400 hover:text-gray-600"
            }`}
          >
            {item.icon}
            <span className="text-xs font-medium">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function ShiftRow({ shift }: { shift: Shift }) {
  return (
    <div className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
      <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
        <Calendar size={14} className="text-blue-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{shift.locationName}</p>
        <p className="text-xs text-gray-400">
          {format(parseISO(shift.scheduledDate), "EEE, MMM d")} · {shift.scheduledStartTime}–{shift.scheduledEndTime}
        </p>
      </div>
    </div>
  );
}

function ShiftCard({ shift }: { shift: Shift }) {
  const statusVariant =
    shift.status === "active"
      ? "success"
      : shift.status === "scheduled"
      ? "info"
      : shift.status === "completed"
      ? "neutral"
      : "danger";

  return (
    <Card padding="sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold text-gray-900">{shift.locationName}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {format(parseISO(shift.scheduledDate), "EEE, MMM d yyyy")}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {shift.scheduledStartTime} – {shift.scheduledEndTime}
          </p>
        </div>
        <Badge variant={statusVariant} dot={shift.status === "active"}>
          {shift.status}
        </Badge>
      </div>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse">
          <div className="h-4 bg-gray-100 rounded w-2/3 mb-2" />
          <div className="h-3 bg-gray-100 rounded w-1/2" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-gray-300">
      <div className="mb-3 opacity-50">{icon}</div>
      <p className="text-sm text-gray-400">{message}</p>
    </div>
  );
}

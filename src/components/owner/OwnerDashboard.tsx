"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Users,
  Plus,
  LogOut,
  Bell,
  BarChart3,
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { logOut } from "@/lib/auth";
import {
  getWorkersByOwner,
  subscribeWorkerStatuses,
  getShiftsByOwner,
  subscribeNotifications,
  markAllNotificationsRead,
} from "@/lib/db";
import { AssignShiftModal } from "./AssignShiftModal";
import { LiveMap } from "./LiveMap";
import type { UserProfile, WorkerStatus, Shift, Notification } from "@/types";
import { format, parseISO, isToday } from "date-fns";

type Tab = "dashboard" | "map" | "workers" | "reports" | "notifications";

export function OwnerDashboard() {
  const { profile } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [workers, setWorkers] = useState<UserProfile[]>([]);
  const [workerStatuses, setWorkerStatuses] = useState<WorkerStatus[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [w, s] = await Promise.all([
        getWorkersByOwner(profile.uid),
        getShiftsByOwner(profile.uid),
      ]);
      setWorkers(w);
      setShifts(s);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Subscribe to real-time worker statuses
  useEffect(() => {
    if (workers.length === 0) return;
    const ids = workers.map((w) => w.uid);
    const unsub = subscribeWorkerStatuses(profile!.uid, ids, setWorkerStatuses);
    return unsub;
  }, [workers, profile]);

  // Subscribe to notifications
  useEffect(() => {
    if (!profile) return;
    const unsub = subscribeNotifications(profile.uid, setNotifications);
    return unsub;
  }, [profile]);

  async function handleLogout() {
    await logOut();
    router.push("/");
  }

  function copyBusinessId() {
    if (!profile) return;
    navigator.clipboard.writeText(profile.uid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeWorkers = workerStatuses.filter((w) => w.isOnShift);
  const todayShifts = shifts.filter((s) => isToday(parseISO(s.scheduledDate)));
  const completedToday = todayShifts.filter((s) => s.status === "completed");

  async function handleViewNotifications() {
    setTab("notifications");
    if (unreadCount > 0 && profile) {
      await markAllNotificationsRead(profile.uid);
    }
  }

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
          <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center">
            <MapPin size={18} className="text-white" />
          </div>
          <div>
            <p className="text-xs text-gray-400">Owner Dashboard</p>
            <p className="text-sm font-semibold text-gray-900">{profile?.displayName}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleViewNotifications}
            className="relative p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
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
        {tab === "dashboard" && (
          <div className="p-4 flex flex-col gap-4">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <StatCard
                label="Active Now"
                value={activeWorkers.length}
                color="emerald"
                icon={<CheckCircle size={16} />}
              />
              <StatCard
                label="Today's Shifts"
                value={todayShifts.length}
                color="blue"
                icon={<Calendar size={16} />}
              />
              <StatCard
                label="Completed"
                value={completedToday.length}
                color="indigo"
                icon={<BarChart3 size={16} />}
              />
            </div>

            {/* Business ID */}
            <Card padding="sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-400 font-medium">Your Business ID</p>
                  <p className="text-xs font-mono text-gray-600 mt-0.5 truncate max-w-[200px]">
                    {profile?.uid}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">Share with workers to link accounts</p>
                </div>
                <button
                  onClick={copyBusinessId}
                  className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {copied ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
                </button>
              </div>
            </Card>

            {/* Active Workers */}
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-gray-700">Active Workers</h2>
                <Button
                  size="sm"
                  onClick={() => setShowAssignModal(true)}
                >
                  <Plus size={14} />
                  Assign Shift
                </Button>
              </div>
              {activeWorkers.length === 0 ? (
                <div className="text-center py-6 text-gray-300">
                  <Users size={28} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm text-gray-400">No workers on shift</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {activeWorkers.map((w) => (
                    <WorkerStatusRow key={w.uid} status={w} />
                  ))}
                </div>
              )}
            </Card>

            {/* Today's Schedule */}
            <Card>
              <h2 className="text-sm font-semibold text-gray-700 mb-3">Today&apos;s Schedule</h2>
              {todayShifts.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">No shifts today</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {todayShifts.map((s) => (
                    <TodayShiftRow key={s.id} shift={s} />
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === "map" && (
          <div className="p-4 flex flex-col gap-3 h-full">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Live Map</h2>
              <Badge variant={activeWorkers.length > 0 ? "success" : "neutral"} dot={activeWorkers.length > 0}>
                {activeWorkers.length} active
              </Badge>
            </div>
            <div className="rounded-2xl overflow-hidden border border-gray-100 shadow-sm" style={{ height: "calc(100vh - 220px)" }}>
              <LiveMap workers={workerStatuses} />
            </div>
          </div>
        )}

        {tab === "workers" && (
          <div className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Workers ({workers.length})</h2>
              <Button size="sm" onClick={() => setShowAssignModal(true)}>
                <Plus size={14} />
                Assign Shift
              </Button>
            </div>
            {loading ? (
              <LoadingSkeleton />
            ) : workers.length === 0 ? (
              <div className="text-center py-16 text-gray-300">
                <Users size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm text-gray-400">No workers yet</p>
                <p className="text-xs text-gray-400 mt-1">Share your Business ID with workers to link them</p>
              </div>
            ) : (
              workers.map((w) => {
                const status = workerStatuses.find((s) => s.uid === w.uid);
                return (
                  <Card key={w.uid} padding="sm">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                        {w.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900">{w.displayName}</p>
                        <p className="text-xs text-gray-400 truncate">{w.email}</p>
                      </div>
                      <Badge
                        variant={status?.isOnShift ? "success" : "neutral"}
                        dot={status?.isOnShift}
                      >
                        {status?.isOnShift ? "On Shift" : "Off"}
                      </Badge>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {tab === "reports" && (
          <div className="p-4 flex flex-col gap-3">
            <h2 className="text-base font-semibold text-gray-900">Shift Reports</h2>
            {loading ? (
              <LoadingSkeleton />
            ) : shifts.length === 0 ? (
              <div className="text-center py-16 text-gray-300">
                <BarChart3 size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm text-gray-400">No shift data yet</p>
              </div>
            ) : (
              <>
                {/* Summary */}
                <div className="grid grid-cols-2 gap-3">
                  <Card padding="sm">
                    <p className="text-xs text-gray-400">Total Shifts</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{shifts.length}</p>
                  </Card>
                  <Card padding="sm">
                    <p className="text-xs text-gray-400">Completed</p>
                    <p className="text-2xl font-bold text-emerald-600 mt-1">
                      {shifts.filter((s) => s.status === "completed").length}
                    </p>
                  </Card>
                </div>

                {/* Shift list */}
                {shifts.map((s) => (
                  <Card key={s.id} padding="sm">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {s.workerName}
                          </p>
                          <Badge
                            variant={
                              s.status === "completed"
                                ? "success"
                                : s.status === "active"
                                ? "info"
                                : s.status === "missed"
                                ? "danger"
                                : "neutral"
                            }
                            dot={s.status === "active"}
                          >
                            {s.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{s.locationName}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {format(parseISO(s.scheduledDate), "EEE, MMM d")} · {s.scheduledStartTime}–{s.scheduledEndTime}
                        </p>
                        {s.checkInTime && (
                          <p className="text-xs text-gray-400 mt-0.5">
                            In: {format(parseISO(s.checkInTime), "HH:mm")}
                            {s.checkOutTime && ` · Out: ${format(parseISO(s.checkOutTime), "HH:mm")}`}
                            {s.checkOutTime && ` · ${shiftDuration(s)}`}
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </>
            )}
          </div>
        )}

        {tab === "notifications" && (
          <div className="p-4 flex flex-col gap-3">
            <h2 className="text-base font-semibold text-gray-900">Notifications</h2>
            {notifications.length === 0 ? (
              <div className="text-center py-16 text-gray-300">
                <Bell size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm text-gray-400">No notifications yet</p>
              </div>
            ) : (
              notifications.map((n) => (
                <Card key={n.id} padding="sm">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        n.type === "check_in"
                          ? "bg-emerald-100 text-emerald-600"
                          : "bg-red-100 text-red-500"
                      }`}
                    >
                      {n.type === "check_in" ? (
                        <CheckCircle size={16} />
                      ) : (
                        <XCircle size={16} />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">
                        {n.workerName}{" "}
                        <span className="font-normal text-gray-500">
                          {n.type === "check_in" ? "checked in" : "checked out"}
                        </span>
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {format(parseISO(n.timestamp), "EEE, MMM d · HH:mm")}
                      </p>
                    </div>
                    {!n.read && (
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-1 flex-shrink-0" />
                    )}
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
            { id: "dashboard", icon: <BarChart3 size={20} />, label: "Dashboard" },
            { id: "map", icon: <MapPin size={20} />, label: "Live Map" },
            { id: "workers", icon: <Users size={20} />, label: "Workers" },
            { id: "reports", icon: <Clock size={20} />, label: "Reports" },
            {
              id: "notifications",
              icon: (
                <div className="relative">
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                      {unreadCount > 9 ? "9" : unreadCount}
                    </span>
                  )}
                </div>
              ),
              label: "Alerts",
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => {
              if (item.id === "notifications") {
                handleViewNotifications();
              } else {
                setTab(item.id);
              }
            }}
            className={`flex-1 flex flex-col items-center gap-1 py-3 transition-colors ${
              tab === item.id ? "text-indigo-600" : "text-gray-400 hover:text-gray-600"
            }`}
          >
            {item.icon}
            <span className="text-[10px] font-medium">{item.label}</span>
          </button>
        ))}
      </nav>

      <AssignShiftModal
        open={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        ownerId={profile?.uid || ""}
        workers={workers}
        onSuccess={loadData}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: number;
  color: "emerald" | "blue" | "indigo";
  icon: React.ReactNode;
}) {
  const colors = {
    emerald: "bg-emerald-50 text-emerald-600",
    blue: "bg-blue-50 text-blue-600",
    indigo: "bg-indigo-50 text-indigo-600",
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <div className={`w-7 h-7 rounded-lg flex items-center justify-center mb-2 ${colors[color]}`}>
        {icon}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
    </div>
  );
}

function WorkerStatusRow({ status }: { status: WorkerStatus }) {
  return (
    <div className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
      <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
        {status.displayName.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900">{status.displayName}</p>
        {status.lastSeen && (
          <p className="text-xs text-gray-400">
            Updated {format(parseISO(status.lastSeen), "HH:mm")}
          </p>
        )}
      </div>
      <Badge variant="success" dot>
        Active
      </Badge>
    </div>
  );
}

function TodayShiftRow({ shift }: { shift: Shift }) {
  const statusVariant =
    shift.status === "active"
      ? "success"
      : shift.status === "completed"
      ? "neutral"
      : shift.status === "missed"
      ? "danger"
      : "info";

  return (
    <div className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{shift.workerName}</p>
        <p className="text-xs text-gray-400">
          {shift.locationName} · {shift.scheduledStartTime}–{shift.scheduledEndTime}
        </p>
      </div>
      <Badge variant={statusVariant} dot={shift.status === "active"}>
        {shift.status}
      </Badge>
    </div>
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

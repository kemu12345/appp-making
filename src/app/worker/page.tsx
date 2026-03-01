"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { WorkerDashboard } from "@/components/worker/WorkerDashboard";
import { MapPin } from "lucide-react";

export default function WorkerPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user || !profile) {
        router.replace("/");
      } else if (profile.role === "owner") {
        router.replace("/owner");
      }
    }
  }, [loading, user, profile, router]);

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center animate-pulse">
            <MapPin size={24} className="text-white" />
          </div>
          <p className="text-sm text-gray-400">Loading…</p>
        </div>
      </div>
    );
  }

  if (profile.role !== "worker") return null;

  return <WorkerDashboard />;
}

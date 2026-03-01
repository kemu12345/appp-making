"use client";

import React, { useState } from "react";
import { Calendar, Clock, MapPin, User } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createShift } from "@/lib/db";
import type { UserProfile } from "@/types";

interface AssignShiftModalProps {
  open: boolean;
  onClose: () => void;
  ownerId: string;
  workers: UserProfile[];
  onSuccess: () => void;
}

export function AssignShiftModal({
  open,
  onClose,
  ownerId,
  workers,
  onSuccess,
}: AssignShiftModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    workerId: "",
    scheduledDate: "",
    scheduledStartTime: "",
    scheduledEndTime: "",
    locationName: "",
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.workerId) {
      setError("Please select a worker.");
      return;
    }
    if (!form.scheduledDate || !form.scheduledStartTime || !form.scheduledEndTime) {
      setError("Please fill in all date and time fields.");
      return;
    }
    if (!form.locationName.trim()) {
      setError("Please enter a location name.");
      return;
    }

    const worker = workers.find((w) => w.uid === form.workerId);
    if (!worker) return;

    setLoading(true);
    try {
      await createShift({
        workerId: form.workerId,
        workerName: worker.displayName,
        ownerId,
        scheduledDate: form.scheduledDate,
        scheduledStartTime: form.scheduledStartTime,
        scheduledEndTime: form.scheduledEndTime,
        locationName: form.locationName,
        status: "scheduled",
      });
      setForm({
        workerId: "",
        scheduledDate: "",
        scheduledStartTime: "",
        scheduledEndTime: "",
        locationName: "",
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError("Failed to assign shift. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Assign New Shift">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Worker select */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-gray-700">Worker</label>
          <div className="relative">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <User size={16} />
            </div>
            <select
              name="workerId"
              value={form.workerId}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 py-2.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 appearance-none"
            >
              <option value="">Select a worker…</option>
              {workers.map((w) => (
                <option key={w.uid} value={w.uid}>
                  {w.displayName} ({w.email})
                </option>
              ))}
            </select>
          </div>
        </div>

        <Input
          label="Date"
          name="scheduledDate"
          type="date"
          value={form.scheduledDate}
          onChange={handleChange}
          icon={<Calendar size={16} />}
          required
          min={new Date().toISOString().split("T")[0]}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Start Time"
            name="scheduledStartTime"
            type="time"
            value={form.scheduledStartTime}
            onChange={handleChange}
            icon={<Clock size={16} />}
            required
          />
          <Input
            label="End Time"
            name="scheduledEndTime"
            type="time"
            value={form.scheduledEndTime}
            onChange={handleChange}
            icon={<Clock size={16} />}
            required
          />
        </div>

        <Input
          label="Location Name"
          name="locationName"
          placeholder="e.g. Main Store, Warehouse A"
          value={form.locationName}
          onChange={handleChange}
          icon={<MapPin size={16} />}
          required
        />

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" fullWidth onClick={onClose} type="button">
            Cancel
          </Button>
          <Button variant="primary" fullWidth loading={loading} type="submit">
            Assign Shift
          </Button>
        </div>
      </form>
    </Modal>
  );
}

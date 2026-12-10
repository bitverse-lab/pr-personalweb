"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { FiArrowRight, FiDroplet, FiEdit3 } from "react-icons/fi";
import StartWorkoutButton from "./workouts/StartWorkoutButton";
import { logWeight } from "@/features/health/weight-actions";
import { addWater } from "@/features/health/nutrition-actions";
import { useToast } from "@/components/shared/ToastProvider";

/** Everything worth logging today, without leaving the overview. */
export default function QuickLog({
  today,
  lastWeight,
  activeWorkoutId,
}: {
  today: string;
  lastWeight: number | null;
  activeWorkoutId: string | null;
}) {
  const [weight, setWeight] = useState(lastWeight?.toString() ?? "");
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const saveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await logWeight({ date: today, weightKg: weight });
      if (result.ok) toast.success(`${result.data.weightKg} kg dicatat`);
      else toast.error(result.error);
    });
  };

  const water = (amountMl: number) =>
    startTransition(async () => {
      const result = await addWater({ date: today, amountMl });
      if (result.ok) toast.success(`+${amountMl} ml air`);
      else toast.error(result.error);
    });

  return (
    <div className="quick-log">
      <form className="quick-log-weight" onSubmit={saveWeight}>
        <label htmlFor="ql-weight" className="quick-log-label">Berat badan</label>
        <div className="input-group input-group-sm">
          <input
            id="ql-weight"
            type="number"
            step="0.1"
            min="20"
            max="400"
            inputMode="decimal"
            className="form-control"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            required
          />
          <span className="input-group-text">kg</span>
          <button type="submit" className="btn btn-outline-primary" disabled={pending || !weight}>
            Catat
          </button>
        </div>
      </form>
      <div>
        <span className="quick-log-label">Air</span>
        <div className="d-flex gap-2">
          {[250, 500].map((ml) => (
            <button key={ml} type="button" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" disabled={pending} onClick={() => water(ml)}>
              <FiDroplet aria-hidden /> +{ml} ml
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="quick-log-label">Makan &amp; latihan</span>
        <div className="d-flex gap-2">
          <Link href="/me/health/nutrition" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1">
            <FiEdit3 aria-hidden /> Catat makanan
          </Link>
          {activeWorkoutId ? (
            <Link href={`/me/health/workouts/${activeWorkoutId}`} className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1">
              Lanjutkan latihan <FiArrowRight aria-hidden />
            </Link>
          ) : (
            <StartWorkoutButton className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1" />
          )}
        </div>
      </div>
    </div>
  );
}

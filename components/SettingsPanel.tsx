"use client";

import { useEffect, useState } from "react";
import type { AppSettings } from "@/types";
import { WANDB_ENTITY, WANDB_PROJECT } from "@/lib/wandb/parse-run-path";

interface SettingsPanelProps {
  settings: AppSettings;
  saving: boolean;
  onSave: (next: Partial<AppSettings>) => Promise<void>;
}

export function SettingsPanel({ settings, saving, onSave }: SettingsPanelProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await onSave(form);
      setMessage("Settings saved and sync triggered.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    }
  }

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="mb-3 text-lg font-semibold">Settings</h2>
      <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 md:col-span-2">
          <span className="text-sm font-medium">W&B run ID</span>
          <input
            className="rounded border border-zinc-300 px-3 py-2 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
            placeholder="hyreiq5"
            value={form.wandbRunId}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, wandbRunId: e.target.value }))
            }
          />
          <span className="text-xs text-zinc-500">
            Uses {WANDB_ENTITY}/{WANDB_PROJECT} automatically.
          </span>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Poll interval (seconds)</span>
          <input
            type="number"
            min={10}
            className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            value={form.pollIntervalSeconds}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                pollIntervalSeconds: Number(e.target.value),
              }))
            }
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Incremental fetch size (lines)</span>
          <input
            type="number"
            min={64}
            className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            value={form.fetchSize}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                fetchSize: Number(e.target.value),
              }))
            }
          />
        </label>

        <div className="md:col-span-2 flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {saving ? "Saving..." : "Save & Sync"}
          </button>
          {message ? <span className="text-sm text-green-700">{message}</span> : null}
          {error ? <span className="text-sm text-red-600">{error}</span> : null}
        </div>
      </form>
    </section>
  );
}

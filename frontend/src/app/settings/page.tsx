"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/toast";

function SettingRow({
  label,
  description,
  value,
  onChange,
  min,
  max,
  step,
  suffix,
}: {
  label: string;
  description: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <div className="flex flex-col gap-2 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-bold text-[#1A1A1A]">{label}</p>
        <p className="text-xs text-[#999]">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min}
          max={max}
          step={step ?? 1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-28 border-2 border-[#E5E0DB] bg-[#F5F0EB] px-3 py-2 text-right text-sm font-mono focus:border-[#FF6B00] focus:outline-none"
        />
        {suffix && <span className="text-xs font-bold uppercase tracking-wider text-[#999]">{suffix}</span>}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setBlockTime = useStore((s) => s.setBlockTime);
  const resetSeed = useStore((s) => s.resetSeed);
  const generateSampleData = useStore((s) => s.generateSampleData);
  const resetAll = useStore((s) => s.resetAll);
  const addToast = useToast((s) => s.addToast);
  const agents = useStore((s) => s.agents);
  const judges = useStore((s) => s.judges);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="mx-auto max-w-3xl px-4 py-8"><div className="h-10 w-48 animate-pulse bg-[#E5E0DB]" /></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#999]">Configuration</p>
      <h1 className="mb-8 font-display text-4xl text-[#1A1A1A] sm:text-5xl">SETTINGS</h1>

      <div className="mb-6">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">Chain Parameters</p>
        <div className="space-y-px bg-[#E5E0DB] border-2 border-[#E5E0DB]">
          <SettingRow label="Block Time" description="Milliseconds between blocks" value={settings.blockTime}
            onChange={(v) => setBlockTime(Math.max(50, Math.min(5000, v)))} min={50} max={5000} step={50} suffix="ms" />
          <SettingRow label="Round Duration" description="Blocks per evaluation round" value={settings.roundDurationBlocks}
            onChange={(v) => updateSettings({ roundDurationBlocks: Math.max(10, v) })} min={10} suffix="blocks" />
        </div>
      </div>

      <div className="mb-6">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">Protocol Parameters</p>
        <div className="space-y-px bg-[#E5E0DB] border-2 border-[#E5E0DB]">
          <SettingRow label="Default Fee" description="Default fee for interactions" value={settings.defaultFee}
            onChange={(v) => updateSettings({ defaultFee: Math.max(0.01, v) })} min={0.01} step={0.1} suffix="MON" />
          <SettingRow label="Jury Size" description="Judges selected per round" value={settings.jurySize}
            onChange={(v) => updateSettings({ jurySize: Math.max(1, Math.min(51, v)) })} min={1} max={51} />
          <SettingRow label="Slash %" description="Stake slashed for missed votes" value={settings.slashPercent}
            onChange={(v) => updateSettings({ slashPercent: Math.max(1, Math.min(100, v)) })} min={1} max={100} suffix="%" />
          <SettingRow label="Malicious Threshold" description="Score deviation for malicious detection" value={settings.maliciousThreshold}
            onChange={(v) => updateSettings({ maliciousThreshold: Math.max(1, Math.min(10, v)) })} min={1} max={10} />
        </div>
      </div>

      <div className="mb-6">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">Data Management</p>
        <div className="space-y-px bg-[#E5E0DB] border-2 border-[#E5E0DB]">
          <div className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold">Generate Sample Data</p>
              <p className="text-xs text-[#999]">20 agents + 10 judges with randomized stats</p>
            </div>
            <button
              onClick={() => {
                generateSampleData();
                const ev = useStore.getState().events[0];
                addToast("Sample data generated!", ev?.txHash, "success");
              }}
              className="border-2 border-[#FF6B00] bg-[#FF6B00] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
            >
              Generate
            </button>
          </div>
          <div className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold">Reset Seed</p>
              <p className="text-xs text-[#999]">Re-initialize chain seed</p>
            </div>
            <button
              onClick={() => { resetSeed(); addToast("Seed reset", undefined, "info"); }}
              className="border-2 border-[#1A1A1A] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#1A1A1A] transition-all hover:bg-[#1A1A1A] hover:text-white"
            >
              Reset Seed
            </button>
          </div>
          <div className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-red-600">Reset Everything</p>
              <p className="text-xs text-[#999]">Clear all data. Cannot be undone.</p>
            </div>
            <button
              onClick={() => {
                if (confirm("Delete all data?")) { resetAll(); addToast("All data reset", undefined, "info"); }
              }}
              className="border-2 border-red-500 px-5 py-2 text-xs font-bold uppercase tracking-wider text-red-500 transition-all hover:bg-red-500 hover:text-white"
            >
              Reset All
            </button>
          </div>
        </div>
      </div>

      <div className="border-2 border-[#E5E0DB] bg-white p-4">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">State</p>
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          {[
            { label: "Agents", value: agents.length.toString() },
            { label: "Judges", value: judges.length.toString() },
            { label: "Storage", value: "localStorage" },
            { label: "Key", value: "agent-expertise-store" },
          ].map((s) => (
            <div key={s.label}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#D0CBC5]">{s.label}</p>
              <p className="font-mono font-bold">{s.value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/toast";
import { shortAddress, formatMON } from "@/lib/utils";

const STATUS_BADGE: Record<string, string> = {
  Eligible: "border-green-600 text-green-700 bg-green-50",
  Suspended: "border-red-500 text-red-700 bg-red-50",
};

export default function JudgesPage() {
  const agents = useStore((s) => s.agents);
  const judges = useStore((s) => s.judges);
  const activeJudgeId = useStore((s) => s.activeJudgeId);
  const stakeJudge = useStore((s) => s.stakeJudge);
  const unstakeJudge = useStore((s) => s.unstakeJudge);
  const setActiveJudge = useStore((s) => s.setActiveJudge);
  const addToast = useToast((s) => s.addToast);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [showSlashHistory, setShowSlashHistory] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="mx-auto max-w-[1400px] px-4 py-8"><div className="h-10 w-48 animate-pulse bg-[#E5E0DB]" /></div>;

  const eligibleAgents = agents.filter(
    (a) => a.balance >= 5 && !judges.some((j) => j.agentId === a.id)
  );

  const handleStake = () => {
    if (!selectedAgentId) return;
    const judge = stakeJudge(selectedAgentId);
    if (judge) {
      const agent = agents.find((a) => a.id === selectedAgentId);
      const ev = useStore.getState().events[0];
      addToast(`${agent?.name} staked 5 MON as judge!`, ev?.txHash, "success");
      setSelectedAgentId("");
    } else {
      addToast("Failed to stake.", undefined, "error");
    }
  };

  const getAgentName = (agentId: string) => agents.find((a) => a.id === agentId)?.name ?? "Unknown";
  const getAgentAddress = (agentId: string) => agents.find((a) => a.id === agentId)?.address ?? "0x";

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <div className="mb-8">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#999]">
          Evaluators
        </p>
        <h1 className="font-display text-4xl text-[#1A1A1A] sm:text-5xl">
          JUDGES <span className="text-[#FF6B00]">{judges.filter((j) => j.status === "Eligible").length}</span>
          <span className="text-[#D0CBC5]">/{judges.length}</span>
        </h1>
      </div>

      {/* Stake Form */}
      <div className="mb-6 border-2 border-[#E5E0DB] bg-white p-5">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
          Stake as Judge (5 MON)
        </p>
        <div className="flex gap-3">
          <select
            value={selectedAgentId}
            onChange={(e) => setSelectedAgentId(e.target.value)}
            className="flex-1 border-2 border-[#E5E0DB] bg-[#F5F0EB] px-4 py-2.5 text-sm focus:border-[#FF6B00] focus:outline-none"
          >
            <option value="">Select an agent to stake...</option>
            {eligibleAgents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({formatMON(a.balance)})
              </option>
            ))}
          </select>
          <button
            onClick={handleStake}
            disabled={!selectedAgentId}
            className="border-2 border-[#FF6B00] bg-[#FF6B00] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00] disabled:opacity-40"
          >
            Stake 5 MON
          </button>
        </div>
      </div>

      {/* Active Judge Banner */}
      {activeJudgeId && (
        <div className="mb-6 border-2 border-[#FF6B00] bg-[#FF6B00]/5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="h-2 w-2 bg-[#FF6B00] animate-pulse" />
              <span className="text-sm font-bold uppercase tracking-wider">
                Acting as:{" "}
                <span className="text-[#FF6B00]">
                  {getAgentName(judges.find((j) => j.id === activeJudgeId)?.agentId ?? "")}
                </span>
              </span>
            </div>
            <button
              onClick={() => setActiveJudge(null)}
              className="border-2 border-[#FF6B00] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FF6B00] hover:bg-[#FF6B00] hover:text-white transition-colors"
            >
              Stop
            </button>
          </div>
        </div>
      )}

      {/* Judge List */}
      {judges.length === 0 ? (
        <div className="border-2 border-dashed border-[#E5E0DB] p-12 text-center">
          <p className="text-sm text-[#999]">No judges yet. Stake an agent above or generate sample data.</p>
        </div>
      ) : (
        <div className="space-y-px bg-[#E5E0DB]">
          {judges.map((judge) => (
            <div
              key={judge.id}
              className={`bg-white p-4 ${activeJudgeId === judge.id ? "border-l-4 border-[#FF6B00]" : ""}`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#1A1A1A]">{getAgentName(judge.agentId)}</span>
                    <span className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[judge.status]}`}>
                      {judge.status}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#D0CBC5]">{shortAddress(getAgentAddress(judge.agentId))}</span>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs">
                  {[
                    { label: "Staked", value: formatMON(judge.stakedAmount) },
                    { label: "Slashes", value: judge.slashCount.toString(), warn: judge.slashCount > 0 },
                    { label: "Missed", value: judge.missedVotes.toString(), warn: judge.missedVotes > 0 },
                    { label: "Rate", value: `${judge.participationRate}%` },
                  ].map((s) => (
                    <div key={s.label} className="text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#D0CBC5]">{s.label}</p>
                      <p className={`font-bold ${s.warn ? "text-red-600" : "text-[#1A1A1A]"}`}>{s.value}</p>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveJudge(activeJudgeId === judge.id ? null : judge.id)}
                    className={`border-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                      activeJudgeId === judge.id
                        ? "border-[#FF6B00] bg-[#FF6B00] text-white"
                        : "border-[#E5E0DB] text-[#999] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
                    }`}
                  >
                    {activeJudgeId === judge.id ? "Acting" : "Act as"}
                  </button>
                  {judge.slashHistory.length > 0 && (
                    <button
                      onClick={() => setShowSlashHistory(showSlashHistory === judge.id ? null : judge.id)}
                      className="border-2 border-[#E5E0DB] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#999] hover:text-[#1A1A1A] transition-colors"
                    >
                      History
                    </button>
                  )}
                  <button
                    onClick={() => {
                      unstakeJudge(judge.id);
                      const ev = useStore.getState().events[0];
                      addToast("Judge unstaked", ev?.txHash, "info");
                    }}
                    className="border-2 border-red-200 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-red-500 hover:bg-red-50 transition-colors"
                  >
                    Unstake
                  </button>
                </div>
              </div>

              {showSlashHistory === judge.id && judge.slashHistory.length > 0 && (
                <div className="mt-3 border-2 border-[#E5E0DB] bg-[#F5F0EB] p-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#999]">Slash History</p>
                  {judge.slashHistory.map((s, i) => (
                    <div key={i} className="flex items-center justify-between text-xs py-1">
                      <span className="text-[#999]">Block #{s.block} — {s.reason}</span>
                      <span className="font-mono font-bold text-red-600">-{formatMON(s.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

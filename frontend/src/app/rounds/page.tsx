"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/toast";
import { shortHash } from "@/lib/utils";

const PHASE_BADGE: Record<string, string> = {
  SUBMISSION: "border-blue-500 text-blue-600 bg-blue-50",
  VOTING: "border-amber-500 text-amber-600 bg-amber-50",
  FINALIZED: "border-green-600 text-green-700 bg-green-50",
};

export default function RoundsPage() {
  const rounds = useStore((s) => s.rounds);
  const agents = useStore((s) => s.agents);
  const judges = useStore((s) => s.judges);
  const createRound = useStore((s) => s.createRound);
  const settings = useStore((s) => s.settings);
  const addToast = useToast((s) => s.addToast);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="mx-auto max-w-[1400px] px-4 py-8"><div className="h-10 w-48 animate-pulse bg-[#E5E0DB]" /></div>;

  const eligibleJudges = judges.filter((j) => j.status === "Eligible");

  const handleCreate = () => {
    if (selectedAgentIds.length === 0) { addToast("Select at least one agent", undefined, "error"); return; }
    if (eligibleJudges.length === 0) { addToast("No eligible judges", undefined, "error"); return; }
    const round = createRound(selectedAgentIds);
    const ev = useStore.getState().events[0];
    addToast(`Round created with ${round.selectedJudgeIds.length} jurors`, ev?.txHash, "success");
    setSelectedAgentIds([]);
    setShowCreate(false);
  };

  const toggleAgent = (id: string) =>
    setSelectedAgentIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const getAgentName = (id: string) => agents.find((a) => a.id === id)?.name ?? "?";

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#999]">Evaluation</p>
          <h1 className="font-display text-4xl text-[#1A1A1A] sm:text-5xl">
            ROUNDS <span className="text-[#FF6B00]">{rounds.length}</span>
          </h1>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="border-2 border-[#FF6B00] bg-[#FF6B00] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
        >
          {showCreate ? "Cancel" : "+ Create Round"}
        </button>
      </div>

      {showCreate && (
        <div className="mb-6 border-2 border-[#E5E0DB] bg-white p-5">
          <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">Create Evaluation Round</p>

          <div className="mb-4 grid grid-cols-2 gap-px bg-[#E5E0DB]">
            <div className="bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#D0CBC5]">Duration</p>
              <p className="font-bold">{settings.roundDurationBlocks} blocks</p>
            </div>
            <div className="bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#D0CBC5]">Jury Size</p>
              <p className="font-bold">{Math.min(settings.jurySize, eligibleJudges.length)} / {eligibleJudges.length}</p>
            </div>
          </div>

          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#666]">Select Agents to Evaluate</p>
          {agents.length === 0 ? (
            <p className="text-xs text-[#999]">No agents available.</p>
          ) : (
            <div className="grid grid-cols-2 gap-px bg-[#E5E0DB] sm:grid-cols-3 lg:grid-cols-4">
              {agents.filter((a) => a.status === "Active").map((agent) => (
                <button
                  key={agent.id}
                  onClick={() => toggleAgent(agent.id)}
                  className={`bg-white p-2.5 text-left text-xs transition-colors ${
                    selectedAgentIds.includes(agent.id)
                      ? "!bg-[#FF6B00]/10 text-[#FF6B00] font-bold"
                      : "text-[#666] hover:bg-[#F5F0EB]"
                  }`}
                >
                  <p className="font-medium">{agent.name}</p>
                  <p className="text-[10px] opacity-60">Rep: {agent.reputationScore}</p>
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={handleCreate}
              disabled={selectedAgentIds.length === 0}
              className="border-2 border-[#FF6B00] bg-[#FF6B00] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00] disabled:opacity-40"
            >
              Create ({selectedAgentIds.length})
            </button>
            <button
              onClick={() => setSelectedAgentIds(agents.filter((a) => a.status === "Active").map((a) => a.id))}
              className="text-xs font-bold uppercase tracking-wider text-[#999] hover:text-[#1A1A1A] transition-colors"
            >
              Select All
            </button>
          </div>
        </div>
      )}

      {rounds.length === 0 ? (
        <div className="border-2 border-dashed border-[#E5E0DB] p-12 text-center">
          <p className="text-sm text-[#999]">No rounds yet.</p>
        </div>
      ) : (
        <div className="grid gap-px bg-[#E5E0DB] sm:grid-cols-2">
          {[...rounds].reverse().map((round) => (
            <Link
              key={round.id}
              href={`/rounds/${round.id}`}
              className="group bg-white p-4 transition-colors hover:bg-[#F5F0EB]"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold text-[#1A1A1A] group-hover:text-[#FF6B00] transition-colors">
                  Round #{round.createdAtBlock}
                </h3>
                <span className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${PHASE_BADGE[round.phase]}`}>
                  {round.phase}
                </span>
              </div>
              <div className="space-y-1 text-xs text-[#999]">
                <div className="flex justify-between">
                  <span>Agents</span>
                  <span className="text-[#1A1A1A]">
                    {round.targetAgentIds.slice(0, 3).map((id) => getAgentName(id)).join(", ")}
                    {round.targetAgentIds.length > 3 ? ` +${round.targetAgentIds.length - 3}` : ""}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Jury</span>
                  <span className="text-[#1A1A1A]">{round.selectedJudgeIds.length} judges</span>
                </div>
                <div className="flex justify-between">
                  <span>Votes</span>
                  <span className="text-[#1A1A1A]">{round.votes.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Seed</span>
                  <span className="font-mono text-[#D0CBC5]">{shortHash(round.seed)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/toast";
import { shortAddress, formatMON, shortHash } from "@/lib/utils";

const PHASE_STEPS = ["SUBMISSION", "VOTING", "FINALIZED"] as const;

export default function RoundDetailPage() {
  const params = useParams();
  const router = useRouter();
  const roundId = params.id as string;

  const round = useStore((s) => s.rounds.find((r) => r.id === roundId));
  const agents = useStore((s) => s.agents);
  const judges = useStore((s) => s.judges);
  const activeJudgeId = useStore((s) => s.activeJudgeId);
  const castVote = useStore((s) => s.castVote);
  const advanceRoundPhase = useStore((s) => s.advanceRoundPhase);
  const finalizeRound = useStore((s) => s.finalizeRound);
  const addToast = useToast((s) => s.addToast);

  const [scores, setScores] = useState<Record<string, number>>({});
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isSelectedJudge = useMemo(
    () => activeJudgeId != null && round?.selectedJudgeIds.includes(activeJudgeId),
    [activeJudgeId, round]
  );

  const hasVoted = useMemo(() => {
    if (!round || !activeJudgeId) return false;
    return round.votes.some((v) => v.judgeId === activeJudgeId);
  }, [round, activeJudgeId]);

  const votesByAgent = useMemo(() => {
    if (!round) return {};
    const map: Record<string, { scores: number[]; avg: number }> = {};
    for (const aid of round.targetAgentIds) {
      const agentVotes = round.votes.filter((v) => v.agentId === aid).map((v) => v.score);
      const avg = agentVotes.length > 0 ? agentVotes.reduce((a, b) => a + b, 0) / agentVotes.length : 0;
      map[aid] = { scores: agentVotes, avg };
    }
    return map;
  }, [round]);

  if (!mounted) return <div className="mx-auto max-w-4xl px-4 py-8"><div className="h-10 w-64 animate-pulse bg-[#E5E0DB]" /></div>;

  if (!round) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 text-center">
        <h1 className="font-display text-4xl text-[#1A1A1A]">NOT FOUND</h1>
        <p className="mt-2 text-[#999]">This round does not exist.</p>
        <button onClick={() => router.push("/rounds")} className="mt-4 border-2 border-[#1A1A1A] px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-[#1A1A1A] hover:text-white transition-colors">
          Back
        </button>
      </div>
    );
  }

  const getAgentName = (id: string) => agents.find((a) => a.id === id)?.name ?? "?";
  const getJudgeAgentName = (jId: string) => {
    const j = judges.find((j2) => j2.id === jId);
    return j ? getAgentName(j.agentId) : "?";
  };

  const handleVote = () => {
    if (!activeJudgeId || !isSelectedJudge) return;
    const agentIds = Object.keys(scores);
    if (agentIds.length === 0) { addToast("Score at least one agent", undefined, "error"); return; }
    for (const agentId of agentIds) castVote(roundId, activeJudgeId, agentId, scores[agentId]);
    const ev = useStore.getState().events[0];
    addToast(`Voted on ${agentIds.length} agents`, ev?.txHash, "success");
    setScores({});
  };

  const currentPhaseIndex = PHASE_STEPS.indexOf(round.phase);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <button onClick={() => router.push("/rounds")} className="mb-4 text-xs font-bold uppercase tracking-wider text-[#999] hover:text-[#1A1A1A] transition-colors">
        &larr; Back to Rounds
      </button>

      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#999]">Round Detail</p>
          <h1 className="font-display text-4xl text-[#1A1A1A]">
            ROUND #{round.createdAtBlock}
          </h1>
          <p className="mt-1 font-mono text-xs text-[#D0CBC5]">Seed: {shortHash(round.seed)}</p>
        </div>
        <span className={`border-2 px-3 py-1 text-xs font-bold uppercase tracking-wider ${
          round.phase === "FINALIZED" ? "border-green-600 text-green-700 bg-green-50"
            : round.phase === "VOTING" ? "border-amber-500 text-amber-600 bg-amber-50"
            : "border-blue-500 text-blue-600 bg-blue-50"
        }`}>
          {round.phase}
        </span>
      </div>

      {/* Phase Timeline */}
      <div className="mb-6 border-2 border-[#E5E0DB] bg-white p-5">
        <div className="flex items-center justify-between">
          {PHASE_STEPS.map((phase, i) => {
            const isActive = round.phase === phase;
            const isComplete = currentPhaseIndex > i;
            return (
              <div key={phase} className="flex flex-1 items-center">
                <div className="flex flex-col items-center">
                  <div className={`flex h-8 w-8 items-center justify-center text-xs font-bold transition-all ${
                    isActive ? "bg-[#FF6B00] text-white" : isComplete ? "bg-[#1A1A1A] text-white" : "bg-[#E5E0DB] text-[#999]"
                  }`}>
                    {isComplete ? "\u2713" : i + 1}
                  </div>
                  <span className={`mt-2 text-[10px] font-bold uppercase tracking-wider ${
                    isActive ? "text-[#FF6B00]" : isComplete ? "text-[#1A1A1A]" : "text-[#D0CBC5]"
                  }`}>
                    {phase}
                  </span>
                </div>
                {i < PHASE_STEPS.length - 1 && (
                  <div className={`mx-3 h-0.5 flex-1 ${currentPhaseIndex > i ? "bg-[#1A1A1A]" : "bg-[#E5E0DB]"}`} />
                )}
              </div>
            );
          })}
        </div>
        {round.phase !== "FINALIZED" && (
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => { advanceRoundPhase(roundId); addToast("Phase advanced", undefined, "info"); }}
              className="border-2 border-[#E5E0DB] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-[#999] hover:text-[#1A1A1A] transition-colors"
            >
              Advance Phase
            </button>
            {round.phase === "VOTING" && (
              <button
                onClick={() => {
                  finalizeRound(roundId);
                  const ev = useStore.getState().events[0];
                  addToast("Round finalized!", ev?.txHash, "success");
                }}
                className="border-2 border-[#FF6B00] bg-[#FF6B00] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-white hover:bg-transparent hover:text-[#FF6B00] transition-colors"
              >
                Finalize
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        {/* Target Agents */}
        <div className="border-2 border-[#E5E0DB] bg-white p-5">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
            Target Agents ({round.targetAgentIds.length})
          </p>
          <div className="space-y-px bg-[#E5E0DB]">
            {round.targetAgentIds.map((aid) => {
              const agent = agents.find((a) => a.id === aid);
              const data = votesByAgent[aid];
              const isTop = round.results?.topAgentId === aid;
              return (
                <div key={aid} className={`flex items-center justify-between bg-white p-3 text-xs ${isTop ? "border-l-4 border-[#FF6B00]" : ""}`}>
                  <div className="flex items-center gap-2">
                    {isTop && <span className="bg-[#FF6B00] px-1.5 py-0.5 text-[10px] font-bold text-white">TOP</span>}
                    <span className="font-bold">{agent?.name ?? "?"}</span>
                    <span className="text-[#D0CBC5]">Rep: {agent?.reputationScore}</span>
                  </div>
                  <div className="text-right text-[#999]">
                    {data?.scores.length ?? 0} votes
                    {data && data.scores.length > 0 && (
                      <span className="ml-2 font-mono font-bold text-[#1A1A1A]">{data.avg.toFixed(1)}/10</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Jury */}
        <div className="border-2 border-[#E5E0DB] bg-white p-5">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
            Jury ({round.selectedJudgeIds.length})
          </p>
          <div className="space-y-px bg-[#E5E0DB]">
            {round.selectedJudgeIds.map((jId) => {
              const voted = round.votes.some((v) => v.judgeId === jId);
              const isActive = jId === activeJudgeId;
              return (
                <div key={jId} className={`flex items-center justify-between bg-white p-3 text-xs ${isActive ? "border-l-4 border-[#FF6B00]" : ""}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{getJudgeAgentName(jId)}</span>
                    {isActive && <span className="bg-[#FF6B00]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#FF6B00]">YOU</span>}
                  </div>
                  {voted ? (
                    <span className="border border-green-600 bg-green-50 px-1.5 py-0.5 text-[10px] font-bold text-green-700">VOTED</span>
                  ) : (
                    <span className="text-[#D0CBC5]">Pending</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Voting Panel */}
      {round.phase === "VOTING" && isSelectedJudge && !hasVoted && (
        <div className="mb-6 border-2 border-[#FF6B00] bg-[#FF6B00]/5 p-5">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF6B00]">Your Turn</p>
          <h2 className="mb-4 font-display text-2xl text-[#1A1A1A]">CAST VOTES</h2>
          <div className="space-y-3">
            {round.targetAgentIds.map((aid) => {
              const agent = agents.find((a) => a.id === aid);
              return (
                <div key={aid} className="flex items-center gap-3 border-2 border-[#E5E0DB] bg-white p-3">
                  <span className="flex-1 text-sm font-bold">{agent?.name ?? "?"}</span>
                  <input
                    type="range" min="0" max="10"
                    value={scores[aid] ?? 5}
                    onChange={(e) => setScores((s) => ({ ...s, [aid]: parseInt(e.target.value) }))}
                    className="w-32 cursor-pointer"
                  />
                  <span className="w-8 text-right font-display text-2xl text-[#FF6B00]">{scores[aid] ?? 5}</span>
                </div>
              );
            })}
          </div>
          <button
            onClick={handleVote}
            className="mt-4 w-full border-2 border-[#FF6B00] bg-[#FF6B00] py-3 text-xs font-bold uppercase tracking-[0.2em] text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
          >
            Submit Votes
          </button>
        </div>
      )}

      {round.phase === "VOTING" && isSelectedJudge && hasVoted && (
        <div className="mb-6 border-2 border-green-600 bg-green-50 p-4 text-center text-sm font-bold text-green-700">
          You have voted in this round.
        </div>
      )}

      {round.phase === "VOTING" && !isSelectedJudge && (
        <div className="mb-6 border-2 border-[#E5E0DB] bg-white p-4 text-center text-sm text-[#999]">
          {activeJudgeId ? "You are not selected for this jury." : 'Go to Judges page and "Act as Judge" to vote.'}
        </div>
      )}

      {/* Results */}
      {round.results && (
        <div className="border-2 border-[#1A1A1A] bg-[#1A1A1A] p-5 text-white">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF6B00]">Results</p>
          <div className="mb-4 border-b border-white/10 pb-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Top Agent</p>
            <p className="font-display text-4xl text-[#FF6B00]">{getAgentName(round.results.topAgentId)}</p>
          </div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-500">Payouts</p>
          <div className="space-y-1">
            {round.results.payouts.map((p, i) => (
              <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <span className="bg-white/10 px-1.5 py-0.5 text-[10px] font-bold">{p.role}</span>
                  <span className="font-mono text-gray-500">{shortAddress(p.address)}</span>
                </div>
                <span className="font-mono font-bold text-[#FF6B00]">{formatMON(p.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

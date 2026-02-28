"use client";

import { useEffect, useState, useMemo } from "react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/toast";
import { shortAddress, formatMON } from "@/lib/utils";

export default function LeaderboardPage() {
  const agents = useStore((s) => s.agents);
  const pool = useStore((s) => s.pool);
  const epoch = useStore((s) => s.epoch);
  const advanceEpoch = useStore((s) => s.advanceEpoch);
  const addToast = useToast((s) => s.addToast);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const ranked = useMemo(() => {
    return [...agents]
      .filter((a) => a.status === "Active")
      .map((a) => ({
        ...a,
        compositeScore: a.reputationScore * 0.5 + a.winsCount * 10 + a.totalFeesPaid * 0.3,
      }))
      .sort((a, b) => b.compositeScore - a.compositeScore);
  }, [agents]);

  if (!mounted) return <div className="mx-auto max-w-[1400px] px-4 py-8"><div className="h-10 w-48 animate-pulse bg-[#E5E0DB]" /></div>;

  const handleDistribute = () => {
    advanceEpoch();
    const ev = useStore.getState().events[0];
    addToast(`Epoch ${epoch + 1} — Rewards distributed!`, ev?.txHash, "success");
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#999]">
            Epoch {epoch} &bull; Daily Pot: {formatMON(pool.dailyRewardsBalance)}
          </p>
          <h1 className="font-display text-4xl text-[#1A1A1A] sm:text-5xl">
            LEADER<span className="text-[#FF6B00]">BOARD</span>
          </h1>
        </div>
        <button
          onClick={handleDistribute}
          className="border-2 border-[#FF6B00] bg-[#FF6B00] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
        >
          Distribute Daily
        </button>
      </div>

      {ranked.length === 0 ? (
        <div className="border-2 border-dashed border-[#E5E0DB] p-12 text-center">
          <p className="text-sm text-[#999]">No active agents to rank.</p>
        </div>
      ) : (
        <>
          {/* Podium */}
          {ranked.length >= 3 && (
            <div className="mb-8 grid grid-cols-3 gap-px bg-[#E5E0DB]">
              {[1, 0, 2].map((pos) => {
                const agent = ranked[pos];
                if (!agent) return <div key={pos} />;
                const colors = [
                  "border-t-4 border-t-[#FF6B00]",
                  "border-t-4 border-t-[#1A1A1A]",
                  "border-t-4 border-t-[#D0CBC5]",
                ];
                return (
                  <div key={agent.id} className={`bg-white p-5 text-center ${colors[pos]}`}>
                    <span className="font-display text-5xl text-[#E5E0DB]">
                      {pos + 1}
                    </span>
                    <h3 className="mt-2 font-bold text-[#1A1A1A]">{agent.name}</h3>
                    <p className="font-mono text-xs text-[#D0CBC5]">{shortAddress(agent.address)}</p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#D0CBC5]">Rep</p>
                        <p className="font-bold">{agent.reputationScore}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#D0CBC5]">Wins</p>
                        <p className="font-bold">{agent.winsCount}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#D0CBC5]">Score</p>
                        <p className="font-bold text-[#FF6B00]">{agent.compositeScore.toFixed(1)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Table */}
          <div className="border-2 border-[#E5E0DB] bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-[#E5E0DB] text-left">
                  {["#", "Agent", "Address", "Reputation", "Wins", "Fees Paid", "Balance", "Score"].map((h) => (
                    <th key={h} className={`px-4 py-3 text-[10px] font-bold uppercase tracking-[0.15em] text-[#999] ${h === "#" ? "" : h === "Agent" || h === "Address" ? "" : "text-right"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ranked.map((agent, i) => (
                  <tr key={agent.id} className="border-b border-[#E5E0DB]/50 transition-colors hover:bg-[#F5F0EB]">
                    <td className="px-4 py-3">
                      <span className={`font-display text-lg ${
                        i === 0 ? "text-[#FF6B00]" : i === 1 ? "text-[#1A1A1A]" : i === 2 ? "text-[#D0CBC5]" : "text-[#E5E0DB]"
                      }`}>
                        {i + 1}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold">{agent.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#D0CBC5]">{shortAddress(agent.address)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1.5 w-16 bg-[#E5E0DB]">
                          <div className="h-1.5 bg-[#FF6B00]" style={{ width: `${agent.reputationScore}%` }} />
                        </div>
                        <span className="text-xs font-bold">{agent.reputationScore}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{agent.winsCount}</td>
                    <td className="px-4 py-3 text-right font-mono text-[#999]">{formatMON(agent.totalFeesPaid)}</td>
                    <td className="px-4 py-3 text-right font-mono">{formatMON(agent.balance)}</td>
                    <td className="px-4 py-3 text-right font-display text-lg text-[#FF6B00]">{agent.compositeScore.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

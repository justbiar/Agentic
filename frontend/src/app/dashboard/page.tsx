"use client";

import { useStore } from "@/lib/store";
import { shortHash, formatMON, shortAddress } from "@/lib/utils";
import { fetchAgentTransactions, ExplorerTransaction } from "@/lib/explorer";
import { useEffect, useState } from "react";
import { useBlockNumber } from "wagmi";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

const EVENT_COLORS: Record<string, string> = {
  AgentPaidFee: "text-blue-600",
  JudgeStaked: "text-[#FF6B00]",
  RoundCreated: "text-amber-600",
  JurySelected: "text-cyan-600",
  VoteCast: "text-green-600",
  JudgeSlashed: "text-red-600",
  PayoutDistributed: "text-emerald-600",
  AgentRegistered: "text-purple-600",
  JudgeUnstaked: "text-orange-600",
  DailyReward: "text-amber-500",
  EpochAdvanced: "text-[#999]",
};

const PIE_COLORS = ["#FF6B00", "#1A1A1A", "#D0CBC5", "#999"];

export default function DashboardPage() {
  const chain = useStore((s) => s.chain);
  const pool = useStore((s) => s.pool);
  const events = useStore((s) => s.events);
  const agents = useStore((s) => s.agents);
  const judges = useStore((s) => s.judges);
  const rounds = useStore((s) => s.rounds);
  const epoch = useStore((s) => s.epoch);

  const { data: blockNumber } = useBlockNumber({ watch: true });

  const [mounted, setMounted] = useState(false);
  const [liveActivity, setLiveActivity] = useState<{ agentName: string, tx: ExplorerTransaction }[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);

  useEffect(() => {
    setMounted(true);

    // Fetch live on-chain explorer activity for the agents
    const fetchActivity = async () => {
      if (agents.length === 0) {
        setLoadingActivity(false);
        return;
      }

      try {
        setLoadingActivity(true);
        // Only fetch for top 5 to avoid rate-limiting
        const targetAgents = [...agents].slice(0, 5);

        const allTxs = await Promise.all(
          targetAgents.map(async (agent) => {
            const txs = await fetchAgentTransactions(agent.address, 3);
            return txs.map(tx => ({ agentName: agent.name, tx }));
          })
        );

        // Flatten and sort by timestamp descending
        const merged = allTxs.flat().sort((a, b) =>
          parseInt(b.tx.timeStamp) - parseInt(a.tx.timeStamp)
        );

        setLiveActivity(merged);
      } catch (e) {
        console.error("Error fetching live activity", e);
      } finally {
        setLoadingActivity(false);
      }
    };

    fetchActivity();

    // Auto refresh every 30 seconds
    const interval = setInterval(fetchActivity, 30000);
    return () => clearInterval(interval);
  }, [agents]);

  if (!mounted) {
    return (
      <div className="mx-auto max-w-[1400px] px-4 py-8">
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse border-2 border-[#E5E0DB] bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  const poolData = [
    { name: "Available", value: Math.max(0, pool.totalBalance - pool.treasuryBalance - pool.dailyRewardsBalance - pool.judgeRewardsBalance) },
    { name: "Judge Rewards", value: pool.judgeRewardsBalance },
    { name: "Daily Rewards", value: pool.dailyRewardsBalance },
    { name: "Treasury", value: pool.treasuryBalance },
  ].filter((d) => d.value > 0);

  const topAgents = [...agents]
    .sort((a, b) => b.reputationScore - a.reputationScore)
    .slice(0, 8)
    .map((a) => ({
      name: a.name.length > 10 ? a.name.slice(0, 10) + "..." : a.name,
      score: a.reputationScore,
    }));

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#999]">
            Overview
          </p>
          <h1 className="font-display text-4xl text-[#1A1A1A] sm:text-5xl">
            DASHBOARD
          </h1>
        </div>
        <div className="flex items-center gap-2 border-2 border-[#1A1A1A]/10 bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider">
          <span className="text-[#999]">Epoch</span>
          <span className="text-[#1A1A1A]">{epoch}</span>
        </div>
      </div>

      {/* KPI Row */}
      <div className="mb-6 grid grid-cols-2 gap-px bg-[#E5E0DB] sm:grid-cols-4">
        {[
          { label: "Block", value: blockNumber !== undefined ? `#${blockNumber.toLocaleString()}` : `#${chain.blockNumber.toLocaleString()}`, mono: true },
          { label: "Prevrandao", value: shortHash(chain.prevrandao), accent: true, mono: true },
          { label: "Agents / Judges", value: `${agents.length} / ${judges.length}` },
          { label: "Rounds", value: `${rounds.length} (${rounds.filter((r) => r.phase !== "FINALIZED").length} active)` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
              {kpi.label}
            </p>
            <p
              className={`mt-1 text-lg font-bold ${kpi.accent ? "text-[#FF6B00]" : "text-[#1A1A1A]"} ${kpi.mono ? "font-mono" : ""}`}
            >
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        {/* Pool Breakdown */}
        <div className="border-2 border-[#E5E0DB] bg-white p-5">
          <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
            Pool Breakdown
          </p>
          {poolData.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-sm text-[#999]">
              No funds in pool yet
            </div>
          ) : (
            <div className="flex items-center gap-6">
              <div className="h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={poolData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={70}
                      dataKey="value"
                      stroke="none"
                    >
                      {poolData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "2px solid #E5E0DB",
                        borderRadius: "0",
                        fontSize: "12px",
                        color: "#1A1A1A",
                      }}
                      formatter={(v) => (v != null ? formatMON(v as number) : "")}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 text-sm">
                {poolData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <div
                      className="h-3 w-3"
                      style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                    />
                    <span className="text-[#666]">{d.name}</span>
                    <span className="ml-auto font-mono font-bold text-[#1A1A1A]">
                      {formatMON(d.value)}
                    </span>
                  </div>
                ))}
                <div className="border-t-2 border-[#E5E0DB] pt-2">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-[#666]">Total</span>
                    <span className="font-mono text-[#FF6B00]">
                      {formatMON(pool.totalBalance)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top Reputation */}
        <div className="border-2 border-[#E5E0DB] bg-white p-5">
          <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
            Top Agent Reputation
          </p>
          {topAgents.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-sm text-[#999]">
              No agents registered yet
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topAgents} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E0DB" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: "#999", fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={80}
                    tick={{ fill: "#666", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "2px solid #E5E0DB",
                      borderRadius: "0",
                      fontSize: "12px",
                      color: "#1A1A1A",
                    }}
                  />
                  <Bar dataKey="score" fill="#FF6B00" radius={[0, 2, 2, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Activity Feed */}
      <div className="border-2 border-[#E5E0DB] bg-white p-5">
        <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
          Activity Feed
        </p>
        {events.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#999]">
            No activity yet. Start the chain and register some agents!
          </div>
        ) : (
          <div className="max-h-96 space-y-0 overflow-y-auto divide-y divide-[#E5E0DB]/50">
            {events.slice(0, 100).map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-3 px-2 py-2.5 text-xs hover:bg-[#F5F0EB]/50 transition-colors"
              >
                <span className="mt-0.5 shrink-0 font-mono text-[#D0CBC5]">
                  #{ev.block}
                </span>
                <span
                  className={`shrink-0 w-32 font-bold uppercase tracking-wider text-[10px] ${EVENT_COLORS[ev.type] ?? "text-[#999]"}`}
                >
                  {ev.type}
                </span>
                <span className="flex-1 text-[#666]">
                  {ev.description}
                </span>
                <span className="shrink-0 font-mono text-[#D0CBC5]">
                  {shortHash(ev.txHash)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Monad Explorer Feed */}
      <div className="mt-6 border-2 border-[#1A1A1A] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF6B00]">
            Live Agent On-Chain Activity (Monad Testnet)
          </p>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${loadingActivity ? 'bg-amber-400' : 'bg-green-400'}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${loadingActivity ? 'bg-amber-500' : 'bg-green-500'}`}></span>
            </span>
            <span className="text-[10px] font-bold uppercase text-[#999]">
              {loadingActivity ? "Syncing..." : "Live"}
            </span>
          </div>
        </div>

        {loadingActivity && liveActivity.length === 0 ? (
          <div className="py-8 text-center">
            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-[#E5E0DB] border-t-[#FF6B00]" />
            <p className="mt-3 text-xs text-[#999]">Fetching explorer data...</p>
          </div>
        ) : liveActivity.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#999]">
            No recent on-chain activity found for these agents on Monad Testnet.
          </div>
        ) : (
          <div className="max-h-96 space-y-0 overflow-y-auto divide-y divide-[#E5E0DB]/50">
            {liveActivity.map(({ agentName, tx }, i) => (
              <a
                key={`${tx.hash}-${i}`}
                href={`https://testnet.monadexplorer.com/tx/${tx.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3 px-2 py-3 text-xs hover:bg-[#F5F0EB]/50 transition-colors"
              >
                <div className="flex w-full sm:w-auto items-center justify-between gap-3">
                  <span className="shrink-0 font-mono text-[#1A1A1A] group-hover:text-[#FF6B00]">
                    {shortAddress(agentName)}
                  </span>
                  <span className="sm:hidden text-[10px] text-[#999]">
                    {new Date(parseInt(tx.timeStamp) * 1000).toLocaleTimeString()}
                  </span>
                </div>

                <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 overflow-hidden">
                  <span className="shrink-0 rounded border border-[#E5E0DB] bg-[#F5F0EB] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#666]">
                    {tx.functionName ? tx.functionName.split('(')[0] : "Transfer"}
                  </span>

                  <span className="truncate text-[#999] group-hover:text-[#666]">
                    {tx.to ? `To: ${shortAddress(tx.to)}` : "Contract Creation"}
                    {parseInt(tx.value) > 0 && ` • ${formatMON(parseInt(tx.value) / 1e18)} MON`}
                  </span>
                </div>

                <div className="hidden sm:flex shrink-0 items-center justify-end gap-3 w-32">
                  <span className="text-[10px] text-[#999]">
                    {new Date(parseInt(tx.timeStamp) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <svg className="h-3.5 w-3.5 text-[#D0CBC5] group-hover:text-[#FF6B00]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

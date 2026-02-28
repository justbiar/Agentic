import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Agent,
  Judge,
  Pool,
  Round,
  ActivityEvent,
  ChainState,
  SimSettings,
  Vote,
  RoundPhase,
} from "./types";
import {
  generateAddress,
  generateTxHash,
  uid,
  nextSeed,
  deterministicShuffle,
} from "./utils";
import { keccak256 } from "js-sha3";

// ── Initial States ──

const INITIAL_CHAIN: ChainState = {
  blockNumber: 1,
  blockTime: 400,
  prevrandao:
    "0x" + keccak256("monad-agent-expertise-genesis-seed-2024"),
  seed: "0x" + keccak256("monad-agent-expertise-genesis-seed-2024"),
  running: false,
};

const INITIAL_POOL: Pool = {
  totalBalance: 0,
  treasuryBalance: 0,
  dailyRewardsBalance: 0,
  judgeRewardsBalance: 0,
};

const INITIAL_SETTINGS: SimSettings = {
  blockTime: 400,
  defaultFee: 0.5,
  jurySize: 11,
  slashPercent: 10,
  roundDurationBlocks: 1500,
  maliciousThreshold: 4,
};

// ── Store Interface ──

interface AppStore {
  // State
  chain: ChainState;
  agents: Agent[];
  judges: Judge[];
  pool: Pool;
  rounds: Round[];
  events: ActivityEvent[];
  settings: SimSettings;
  activeJudgeId: string | null; // "Act as Judge"
  epoch: number;

  // Chain actions
  startChain: () => void;
  stopChain: () => void;
  advanceBlock: () => void;
  setBlockTime: (ms: number) => void;

  // Agent actions
  registerAgent: (name: string, tags: string[]) => Agent;
  payFee: (agentId: string, amount: number) => void;

  // Judge actions
  stakeJudge: (agentId: string) => Judge | null;
  unstakeJudge: (judgeId: string) => void;
  setActiveJudge: (judgeId: string | null) => void;

  // Round actions
  createRound: (targetAgentIds: string[]) => Round;
  castVote: (roundId: string, judgeId: string, agentId: string, score: number) => void;
  finalizeRound: (roundId: string) => void;
  advanceRoundPhase: (roundId: string) => void;

  // Epoch / Daily
  advanceEpoch: () => void;

  // Settings
  updateSettings: (s: Partial<SimSettings>) => void;

  // Utility
  addEvent: (
    type: ActivityEvent["type"],
    description: string
  ) => ActivityEvent;
  resetSeed: () => void;
  generateSampleData: () => void;
  resetAll: () => void;
}

export const useStore = create<AppStore>()(
  persist(
    (set, get) => ({
      // ── Initial State ──
      chain: INITIAL_CHAIN,
      agents: [],
      judges: [],
      pool: INITIAL_POOL,
      rounds: [],
      events: [],
      settings: INITIAL_SETTINGS,
      activeJudgeId: null,
      epoch: 1,

      // ── Chain Actions ──
      startChain: () =>
        set((s) => ({ chain: { ...s.chain, running: true } })),

      stopChain: () =>
        set((s) => ({ chain: { ...s.chain, running: false } })),

      advanceBlock: () => {
        set((s) => {
          const bn = s.chain.blockNumber + 1;
          const ts = Date.now();
          const newSeed = nextSeed(s.chain.seed, bn, ts);
          return {
            chain: {
              ...s.chain,
              blockNumber: bn,
              prevrandao: newSeed,
              seed: newSeed,
            },
          };
        });

        // Auto-advance epoch every 10 blocks
        if (get().chain.blockNumber % 10 === 0) {
          get().advanceEpoch();
        }
      },

      setBlockTime: (ms) =>
        set((s) => ({
          chain: { ...s.chain, blockTime: ms },
          settings: { ...s.settings, blockTime: ms },
        })),

      // ── Agent Actions ──
      registerAgent: (name, tags) => {
        const agent: Agent = {
          id: uid(),
          name,
          address: generateAddress(),
          tags,
          status: "Active",
          reputationScore: 50,
          totalFeesPaid: 0,
          winsCount: 0,
          lastSeenBlock: get().chain.blockNumber,
          balance: 100,
          createdAtBlock: get().chain.blockNumber,
        };
        const ev = get().addEvent(
          "AgentRegistered",
          `Agent "${name}" registered`
        );
        set((s) => ({ agents: [...s.agents, agent] }));
        void ev;
        return agent;
      },

      payFee: (agentId, amount) => {
        set((s) => {
          const agents = s.agents.map((a) =>
            a.id === agentId
              ? {
                ...a,
                totalFeesPaid: a.totalFeesPaid + amount,
                balance: a.balance - amount,
                lastSeenBlock: s.chain.blockNumber,
              }
              : a
          );
          const pool = {
            ...s.pool,
            totalBalance: s.pool.totalBalance + amount,
            dailyRewardsBalance: s.pool.dailyRewardsBalance + amount * 0.1,
            judgeRewardsBalance: s.pool.judgeRewardsBalance + amount * 0.25,
            treasuryBalance: s.pool.treasuryBalance + amount * 0.05,
          };
          return { agents, pool };
        });
        const agent = get().agents.find((a) => a.id === agentId);
        get().addEvent(
          "AgentPaidFee",
          `${agent?.name ?? "Agent"} paid ${amount.toFixed(2)} MON fee`
        );
      },

      // ── Judge Actions ──
      stakeJudge: (agentId) => {
        const agent = get().agents.find((a) => a.id === agentId);
        if (!agent || agent.balance < 5) return null;
        const existing = get().judges.find((j) => j.agentId === agentId);
        if (existing) return null;

        const judge: Judge = {
          id: uid(),
          agentId,
          stakedAmount: 5,
          slashCount: 0,
          missedVotes: 0,
          participationRate: 100,
          status: "Eligible",
          slashHistory: [],
        };
        set((s) => ({
          judges: [...s.judges, judge],
          agents: s.agents.map((a) =>
            a.id === agentId ? { ...a, balance: a.balance - 5 } : a
          ),
        }));
        get().addEvent(
          "JudgeStaked",
          `${agent.name} staked 5 MON as judge`
        );
        return judge;
      },

      unstakeJudge: (judgeId) => {
        const judge = get().judges.find((j) => j.id === judgeId);
        if (!judge) return;
        const agent = get().agents.find((a) => a.id === judge.agentId);
        set((s) => ({
          judges: s.judges.filter((j) => j.id !== judgeId),
          agents: s.agents.map((a) =>
            a.id === judge.agentId
              ? { ...a, balance: a.balance + judge.stakedAmount }
              : a
          ),
        }));
        get().addEvent(
          "JudgeUnstaked",
          `${agent?.name ?? "Judge"} unstaked`
        );
      },

      setActiveJudge: (judgeId) => set({ activeJudgeId: judgeId }),

      // ── Round Actions ──
      createRound: (targetAgentIds) => {
        const state = get();
        const seed = state.chain.prevrandao;
        const eligible = state.judges.filter(
          (j) => j.status === "Eligible"
        );
        const shuffled = deterministicShuffle(eligible, seed);
        const selectedJudges = shuffled.slice(
          0,
          Math.min(state.settings.jurySize, shuffled.length)
        );

        const round: Round = {
          id: uid(),
          createdAtBlock: state.chain.blockNumber,
          phase: "SUBMISSION",
          durationBlocks: state.settings.roundDurationBlocks,
          selectedJudgeIds: selectedJudges.map((j) => j.id),
          targetAgentIds,
          votes: [],
          results: null,
          seed,
        };

        set((s) => ({ rounds: [...s.rounds, round] }));
        get().addEvent(
          "RoundCreated",
          `Round created with ${selectedJudges.length} jurors, ${targetAgentIds.length} agents`
        );
        get().addEvent(
          "JurySelected",
          `Jury selected using seed ${seed.slice(0, 16)}...`
        );
        return round;
      },

      castVote: (roundId, judgeId, agentId, score) => {
        const vote: Vote = {
          judgeId,
          agentId,
          score: Math.min(10, Math.max(0, score)),
          block: get().chain.blockNumber,
        };
        set((s) => ({
          rounds: s.rounds.map((r) =>
            r.id === roundId ? { ...r, votes: [...r.votes, vote] } : r
          ),
        }));
        const judge = get().judges.find((j) => j.id === judgeId);
        const agent = get().agents.find((a) => a.id === agentId);
        get().addEvent(
          "VoteCast",
          `Judge ${judge?.agentId ? get().agents.find((a) => a.id === judge.agentId)?.name : "?"} voted ${score}/10 for ${agent?.name ?? "agent"}`
        );
      },

      advanceRoundPhase: (roundId) => {
        set((s) => ({
          rounds: s.rounds.map((r) => {
            if (r.id !== roundId) return r;
            const next: Record<RoundPhase, RoundPhase> = {
              SUBMISSION: "VOTING",
              VOTING: "FINALIZED",
              FINALIZED: "FINALIZED",
            };
            return { ...r, phase: next[r.phase] };
          }),
        }));
      },

      finalizeRound: (roundId) => {
        const state = get();
        const round = state.rounds.find((r) => r.id === roundId);
        if (!round || round.phase === "FINALIZED") return;

        // Calculate agent scores
        const scoreMap: Record<string, number[]> = {};
        for (const aId of round.targetAgentIds) {
          scoreMap[aId] = [];
        }
        for (const v of round.votes) {
          if (scoreMap[v.agentId]) {
            scoreMap[v.agentId].push(v.score);
          }
        }

        // Find top agent
        let topAgentId = round.targetAgentIds[0];
        let topAvg = 0;
        for (const [aId, scores] of Object.entries(scoreMap)) {
          const avg =
            scores.length > 0
              ? scores.reduce((a, b) => a + b, 0) / scores.length
              : 0;
          if (avg > topAvg) {
            topAvg = avg;
            topAgentId = aId;
          }
        }

        // Identify judges who didn't vote (slashing)
        const votingJudgeIds = new Set(round.votes.map((v) => v.judgeId));
        const missedJudges = round.selectedJudgeIds.filter(
          (jId) => !votingJudgeIds.has(jId)
        );

        // Pool payout calculation
        const roundPool = Math.min(state.pool.totalBalance, 10); // cap per round
        const topAgentPayout = roundPool * 0.6;
        const judgePayout = roundPool * 0.25;
        const dailyPot = roundPool * 0.1;
        const treasuryPot = roundPool * 0.05;

        const participatingJudges = round.selectedJudgeIds.filter((jId) =>
          votingJudgeIds.has(jId)
        );
        const perJudge =
          participatingJudges.length > 0
            ? judgePayout / participatingJudges.length
            : 0;

        const payouts = [
          {
            address:
              state.agents.find((a) => a.id === topAgentId)?.address ?? "0x",
            amount: topAgentPayout,
            role: "Top Agent",
          },
          ...participatingJudges.map((jId) => {
            const j = state.judges.find((j2) => j2.id === jId);
            const a = state.agents.find(
              (a2) => a2.id === j?.agentId
            );
            return {
              address: a?.address ?? "0x",
              amount: perJudge,
              role: "Judge",
            };
          }),
        ];

        // Apply state changes
        set((s) => {
          // Update round
          const rounds = s.rounds.map((r) =>
            r.id === roundId
              ? {
                ...r,
                phase: "FINALIZED" as RoundPhase,
                results: { topAgentId, payouts },
              }
              : r
          );

          // Update agents - top agent gets reward + reputation boost
          const agents = s.agents.map((a) => {
            if (a.id === topAgentId) {
              return {
                ...a,
                balance: a.balance + topAgentPayout,
                winsCount: a.winsCount + 1,
                reputationScore: Math.min(100, a.reputationScore + 5),
              };
            }
            // Other target agents: small rep change based on scores
            if (round.targetAgentIds.includes(a.id)) {
              const scores = scoreMap[a.id] || [];
              const avg =
                scores.length > 0
                  ? scores.reduce((x, y) => x + y, 0) / scores.length
                  : 5;
              const delta = avg >= 5 ? 1 : -2;
              return {
                ...a,
                reputationScore: Math.max(
                  0,
                  Math.min(100, a.reputationScore + delta)
                ),
              };
            }
            return a;
          });

          // Slash missed judges
          const slashPct = s.settings.slashPercent / 100;
          const judges = s.judges.map((j) => {
            if (missedJudges.includes(j.id)) {
              const slashAmount = j.stakedAmount * slashPct;
              const newMissed = j.missedVotes + 1;
              return {
                ...j,
                stakedAmount: j.stakedAmount - slashAmount,
                slashCount: j.slashCount + 1,
                missedVotes: newMissed,
                status:
                  newMissed >= 3
                    ? ("Suspended" as const)
                    : j.status,
                participationRate: Math.max(
                  0,
                  j.participationRate - 10
                ),
                slashHistory: [
                  ...j.slashHistory,
                  {
                    roundId,
                    amount: slashAmount,
                    reason: "Missed vote",
                    block: s.chain.blockNumber,
                  },
                ],
              };
            }
            // Participating judges get reward
            if (participatingJudges.includes(j.id)) {
              return {
                ...j,
                participationRate: Math.min(
                  100,
                  j.participationRate + 2
                ),
              };
            }
            return j;
          });

          // Update participating judge agent balances
          const agentsWithJudgeRewards = agents.map((a) => {
            const judge = judges.find((j) => j.agentId === a.id);
            if (
              judge &&
              participatingJudges.includes(judge.id)
            ) {
              return { ...a, balance: a.balance + perJudge };
            }
            return a;
          });

          // Update pool
          const pool = {
            totalBalance: s.pool.totalBalance - roundPool,
            treasuryBalance: s.pool.treasuryBalance + treasuryPot,
            dailyRewardsBalance:
              s.pool.dailyRewardsBalance + dailyPot,
            judgeRewardsBalance:
              s.pool.judgeRewardsBalance - judgePayout,
          };

          return {
            rounds,
            agents: agentsWithJudgeRewards,
            judges,
            pool,
          };
        });

        // Events
        const topAgent = get().agents.find((a) => a.id === topAgentId);
        get().addEvent(
          "PayoutDistributed",
          `Round finalized! Top: ${topAgent?.name ?? "?"} (${topAvg.toFixed(1)}/10). Pool: ${roundPool.toFixed(2)} MON distributed`
        );

        // Slash events
        for (const jId of missedJudges) {
          const j = get().judges.find((j2) => j2.id === jId);
          const a = get().agents.find((a2) => a2.id === j?.agentId);
          get().addEvent(
            "JudgeSlashed",
            `Judge ${a?.name ?? "?"} slashed for missed vote`
          );
        }
      },

      // ── Epoch ──
      advanceEpoch: () => {
        const state = get();
        const dailyPot = state.pool.dailyRewardsBalance;

        // Find top agent by composite score
        const sorted = [...state.agents]
          .filter((a) => a.status === "Active")
          .sort((a, b) => {
            const scoreA =
              a.reputationScore * 0.5 +
              a.winsCount * 10 +
              a.totalFeesPaid * 0.3;
            const scoreB =
              b.reputationScore * 0.5 +
              b.winsCount * 10 +
              b.totalFeesPaid * 0.3;
            return scoreB - scoreA;
          });

        const topAgent = sorted[0];
        if (topAgent && dailyPot > 0) {
          set((s) => ({
            epoch: s.epoch + 1,
            agents: s.agents.map((a) =>
              a.id === topAgent.id
                ? { ...a, balance: a.balance + dailyPot * 0.7 }
                : a
            ),
            pool: {
              ...s.pool,
              dailyRewardsBalance: 0,
            },
          }));
          get().addEvent(
            "DailyReward",
            `Epoch ${get().epoch}: ${topAgent.name} won daily reward of ${(dailyPot * 0.7).toFixed(2)} MON`
          );
        } else {
          set((s) => ({ epoch: s.epoch + 1 }));
          get().addEvent(
            "EpochAdvanced",
            `Epoch ${get().epoch} started (no rewards to distribute)`
          );
        }
      },

      // ── Settings ──
      updateSettings: (s) =>
        set((state) => ({
          settings: { ...state.settings, ...s },
          chain:
            s.blockTime !== undefined
              ? { ...state.chain, blockTime: s.blockTime }
              : state.chain,
        })),

      // ── Events ──
      addEvent: (type, description) => {
        const ev: ActivityEvent = {
          id: uid(),
          txHash: generateTxHash(),
          type,
          description,
          block: get().chain.blockNumber,
          timestamp: Date.now(),
        };
        set((s) => ({
          events: [ev, ...s.events].slice(0, 200),
        }));
        return ev;
      },

      // ── Utility ──
      resetSeed: () =>
        set((s) => ({
          chain: {
            ...s.chain,
            seed:
              "0x" +
              keccak256("monad-reset-" + Date.now()),
            prevrandao:
              "0x" +
              keccak256("monad-reset-" + Date.now()),
          },
        })),

      generateSampleData: () => {
        const state = get();
        // Generate exactly 5 random hex addresses to be used as names
        const mockNames = Array.from({ length: 5 }, () => generateAddress());

        const tagSets = [
          ["Monad NFT Profile", "DeFi"],
          ["Monad NFT Profile", "Trading"],
          ["Monad NFT Profile", "Arbitrage"],
          ["Monad NFT Profile", "Lending"],
          ["Monad NFT Profile", "Yield"],
        ];

        const newAgents: Agent[] = mockNames.map((name, i) => ({
          id: uid(),
          name, // Will be 0x... format
          address: name, // Uses the exact same string as address for consistency and direct explorer link parsing
          tags: tagSets[i % tagSets.length],
          status: "Active" as const,
          reputationScore: 70 + Math.floor(Math.random() * 30),
          totalFeesPaid: Math.floor(Math.random() * 20),
          winsCount: Math.floor(Math.random() * 3),
          lastSeenBlock: state.chain.blockNumber,
          balance: 15 + Math.floor(Math.random() * 11), // 15-25 initial, leaves 10-20 after 5 MON stake
          createdAtBlock: state.chain.blockNumber,
        }));

        // All 5 become judges
        const newJudges = newAgents.map((a) => ({
          id: uid(),
          agentId: a.id,
          stakedAmount: 5,
          slashCount: 0,
          missedVotes: 0,
          participationRate: 90 + Math.floor(Math.random() * 10),
          status: "Eligible" as const,
          slashHistory: [],
        }));

        // Deduct stake from judge agents
        for (const j of newJudges) {
          const a = newAgents.find((a2) => a2.id === j.agentId);
          if (a) a.balance -= 5;
        }

        // Add some pool funds from simulated fees
        const poolAdd = newAgents.reduce(
          (sum, a) => sum + a.totalFeesPaid,
          0
        );

        set((s) => ({
          agents: [...s.agents, ...newAgents],
          judges: [...s.judges, ...newJudges],
          pool: {
            totalBalance: s.pool.totalBalance + poolAdd,
            treasuryBalance: s.pool.treasuryBalance + poolAdd * 0.05,
            dailyRewardsBalance:
              s.pool.dailyRewardsBalance + poolAdd * 0.1,
            judgeRewardsBalance:
              s.pool.judgeRewardsBalance + poolAdd * 0.25,
          },
        }));

        get().addEvent(
          "AgentRegistered",
          `Generated ${newAgents.length} sample agents and ${newJudges.length} judges`
        );
      },

      resetAll: () =>
        set({
          chain: {
            ...INITIAL_CHAIN,
            seed: "0x" + keccak256("reset-" + Date.now()),
            prevrandao: "0x" + keccak256("reset-" + Date.now()),
          },
          agents: [],
          judges: [],
          pool: INITIAL_POOL,
          rounds: [],
          events: [],
          settings: INITIAL_SETTINGS,
          activeJudgeId: null,
          epoch: 1,
        }),
    }),
    {
      name: "agent-expertise-store",
    }
  )
);

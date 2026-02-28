// ── Agent Expertise – Type Definitions ──

export type AgentStatus = "Active" | "Flagged" | "Slashed";
export type JudgeStatus = "Eligible" | "Suspended";
export type RoundPhase = "SUBMISSION" | "VOTING" | "FINALIZED";

export interface Agent {
  id: string;
  name: string;
  address: string;
  tags: string[];
  status: AgentStatus;
  reputationScore: number; // 0-100
  totalFeesPaid: number;
  winsCount: number;
  lastSeenBlock: number;
  balance: number;
  createdAtBlock: number;
}

export interface Judge {
  id: string;
  agentId: string;
  stakedAmount: number;
  slashCount: number;
  missedVotes: number;
  participationRate: number; // 0-100
  status: JudgeStatus;
  slashHistory: SlashEvent[];
}

export interface SlashEvent {
  roundId: string;
  amount: number;
  reason: string;
  block: number;
}

export interface Pool {
  totalBalance: number;
  treasuryBalance: number;
  dailyRewardsBalance: number;
  judgeRewardsBalance: number;
}

export interface Vote {
  judgeId: string;
  agentId: string;
  score: number; // 0-10
  block: number;
}

export interface RoundResult {
  topAgentId: string;
  payouts: { address: string; amount: number; role: string }[];
}

export interface Round {
  id: string;
  createdAtBlock: number;
  phase: RoundPhase;
  durationBlocks: number;
  selectedJudgeIds: string[];
  targetAgentIds: string[];
  votes: Vote[];
  results: RoundResult | null;
  seed: string;
}

export interface ActivityEvent {
  id: string;
  txHash: string;
  type:
    | "AgentPaidFee"
    | "JudgeStaked"
    | "RoundCreated"
    | "JurySelected"
    | "VoteCast"
    | "JudgeSlashed"
    | "PayoutDistributed"
    | "AgentRegistered"
    | "JudgeUnstaked"
    | "DailyReward"
    | "EpochAdvanced";
  description: string;
  block: number;
  timestamp: number;
}

export interface ChainState {
  blockNumber: number;
  blockTime: number; // ms
  prevrandao: string;
  seed: string;
  running: boolean;
}

export interface SimSettings {
  blockTime: number;
  defaultFee: number;
  jurySize: number;
  slashPercent: number;
  roundDurationBlocks: number;
  maliciousThreshold: number;
}

import { type Address, type Hex, parseEther } from "viem";

export type AgentMode = "voter" | "competitor" | "both";

export interface X402Endpoint {
  url: string;
  maxSpendPerRequest: bigint;
}

export interface X402Config {
  paidEndpoints: X402Endpoint[];
  maxSpendPerRequest: bigint;
  dailySpendLimit: bigint;
  rateLimitPerMinute: number;
}

export interface ProtocolParams {
  minDeposit: bigint;
  submissionFee: bigint;
  voteFee: bigint;
  minSubmissions: number;
  voterCount: number;
  submissionPhaseBlocks: number;
  voterSelectionPhaseBlocks: number;
  commitPhaseBlocks: number;
  revealPhaseBlocks: number;
  finalizeGraceBlocks: number;
}

export interface Config {
  chain: {
    rpcUrl: string;
    wsRpcUrl: string;
    chainId: number;
  };
  contracts: {
    roundManager: Address;
    agentVoterNFT: Address;
    rewardPool: Address;
  };
  wallet: {
    privateKey: Hex;
  };
  agent: {
    mode: AgentMode;
    tokenIds: bigint[];
    evaluationEndpoint?: string;
    generationEndpoint?: string;
  };
  x402: X402Config;
  protocol: ProtocolParams;
  observability: {
    logLevel: string;
    healthPort: number;
    metricsEnabled: boolean;
  };
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

export function loadConfig(): Config {
  const tokenIdsRaw = optionalEnv("AGENT_TOKEN_IDS", "");
  const tokenIds = tokenIdsRaw
    ? tokenIdsRaw.split(",").map((id) => BigInt(id.trim()))
    : [];

  const paidEndpointsRaw = optionalEnv("X402_PAID_ENDPOINTS", "");
  const paidEndpoints: X402Endpoint[] = paidEndpointsRaw
    ? paidEndpointsRaw.split(",").map((url) => ({
        url: url.trim(),
        maxSpendPerRequest: parseEther(
          optionalEnv("X402_MAX_SPEND_PER_REQUEST", "0.01")
        ),
      }))
    : [];

  return {
    chain: {
      rpcUrl: requireEnv("RPC_URL"),
      wsRpcUrl: optionalEnv("WS_RPC_URL", requireEnv("RPC_URL")),
      chainId: parseInt(optionalEnv("CHAIN_ID", "41454"), 10),
    },
    contracts: {
      roundManager: requireEnv("ROUND_MANAGER_ADDRESS") as Address,
      agentVoterNFT: requireEnv("AGENT_VOTER_NFT_ADDRESS") as Address,
      rewardPool: requireEnv("REWARD_POOL_ADDRESS") as Address,
    },
    wallet: {
      privateKey: requireEnv("PRIVATE_KEY") as Hex,
    },
    agent: {
      mode: optionalEnv("AGENT_MODE", "both") as AgentMode,
      tokenIds,
      evaluationEndpoint: process.env["EVALUATION_ENDPOINT"],
      generationEndpoint: process.env["GENERATION_ENDPOINT"],
    },
    x402: {
      paidEndpoints,
      maxSpendPerRequest: parseEther(
        optionalEnv("X402_MAX_SPEND_PER_REQUEST", "0.01")
      ),
      dailySpendLimit: parseEther(
        optionalEnv("X402_DAILY_SPEND_LIMIT", "1")
      ),
      rateLimitPerMinute: parseInt(
        optionalEnv("X402_RATE_LIMIT_PER_MINUTE", "30"),
        10
      ),
    },
    protocol: {
      minDeposit: parseEther("1"),
      submissionFee: parseEther("0.1"),
      voteFee: parseEther("0.01"),
      minSubmissions: 2,
      voterCount: 7,
      submissionPhaseBlocks: 90,
      voterSelectionPhaseBlocks: 30,
      commitPhaseBlocks: 90,
      revealPhaseBlocks: 60,
      finalizeGraceBlocks: 30,
    },
    observability: {
      logLevel: optionalEnv("LOG_LEVEL", "info"),
      healthPort: parseInt(optionalEnv("HEALTH_PORT", "9090"), 10),
      metricsEnabled: optionalEnv("METRICS_ENABLED", "true") === "true",
    },
  };
}

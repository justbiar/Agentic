import {
  createPublicClient,
  createWalletClient,
  http,
  webSocket,
  getContract,
  type PublicClient,
  type WalletClient,
  type GetContractReturnType,
  type Address,
  type Hash,
  type TransactionReceipt,
  type Chain,
  formatEther,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Config } from "./config.js";
import { RoundManagerABI, AgentVoterNFTABI, RewardPoolABI } from "./abis.js";
import { logger } from "./observability.js";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;
const GAS_BUFFER_PERCENT = 20n;

export interface RoundInfo {
  creator: Address;
  deposit: bigint;
  createdAtBlock: bigint;
  state: number;
  submissionCount: number;
  finalized: boolean;
  voterSetFinalized: boolean;
}

export interface SubmissionInfo {
  agent: Address;
  responseURI: string;
  responseHash: `0x${string}`;
  voteCount: bigint;
}

export type RoundManagerContract = GetContractReturnType<
  typeof RoundManagerABI,
  { public: PublicClient; wallet: WalletClient }
>;

export type AgentVoterNFTContract = GetContractReturnType<
  typeof AgentVoterNFTABI,
  { public: PublicClient; wallet: WalletClient }
>;

export type RewardPoolContract = GetContractReturnType<
  typeof RewardPoolABI,
  { public: PublicClient; wallet: WalletClient }
>;

export class ChainClient {
  readonly publicClient: PublicClient;
  readonly walletClient: WalletClient;
  readonly roundManager: RoundManagerContract;
  readonly agentVoterNFT: AgentVoterNFTContract;
  readonly rewardPool: RewardPoolContract;
  readonly address: Address;

  private constructor(
    publicClient: PublicClient,
    walletClient: WalletClient,
    roundManager: RoundManagerContract,
    agentVoterNFT: AgentVoterNFTContract,
    rewardPool: RewardPoolContract,
    address: Address
  ) {
    this.publicClient = publicClient;
    this.walletClient = walletClient;
    this.roundManager = roundManager;
    this.agentVoterNFT = agentVoterNFT;
    this.rewardPool = rewardPool;
    this.address = address;
  }

  static create(config: Config): ChainClient {
    const monadChain: Chain = {
      id: config.chain.chainId,
      name: "Monad",
      nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
      rpcUrls: {
        default: { http: [config.chain.rpcUrl] },
      },
    };

    const account = privateKeyToAccount(config.wallet.privateKey);

    const transport = config.chain.wsRpcUrl.startsWith("ws")
      ? webSocket(config.chain.wsRpcUrl)
      : http(config.chain.rpcUrl);

    const publicClient = createPublicClient({
      chain: monadChain,
      transport,
    });

    const walletClient = createWalletClient({
      account,
      chain: monadChain,
      transport: http(config.chain.rpcUrl),
    });

    const roundManager = getContract({
      address: config.contracts.roundManager,
      abi: RoundManagerABI,
      client: { public: publicClient, wallet: walletClient },
    });

    const agentVoterNFT = getContract({
      address: config.contracts.agentVoterNFT,
      abi: AgentVoterNFTABI,
      client: { public: publicClient, wallet: walletClient },
    });

    const rewardPool = getContract({
      address: config.contracts.rewardPool,
      abi: RewardPoolABI,
      client: { public: publicClient, wallet: walletClient },
    });

    return new ChainClient(
      publicClient,
      walletClient,
      roundManager,
      agentVoterNFT,
      rewardPool,
      account.address
    );
  }

  async getCurrentBlock(): Promise<bigint> {
    return this.publicClient.getBlockNumber();
  }

  async getRoundState(roundId: bigint): Promise<number> {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "getCurrentPhase",
      args: [roundId],
    });
  }

  async getRoundInfo(roundId: bigint): Promise<RoundInfo> {
    const [creator, deposit, createdAtBlock, state, submissionCount, finalized, voterSetFinalized] =
      await this.publicClient.readContract({
        address: this.roundManager.address,
        abi: RoundManagerABI,
        functionName: "getRound",
        args: [roundId],
      });

    return {
      creator,
      deposit,
      createdAtBlock,
      state,
      submissionCount,
      finalized,
      voterSetFinalized,
    };
  }

  async getRoundCount(): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "roundCount",
    });
  }

  async getSubmission(roundId: bigint, index: bigint): Promise<SubmissionInfo> {
    const [agent, responseURI, responseHash, voteCount] =
      await this.publicClient.readContract({
        address: this.roundManager.address,
        abi: RoundManagerABI,
        functionName: "getSubmission",
        args: [roundId, index],
      });

    return { agent, responseURI, responseHash, voteCount };
  }

  async getSubmissionCount(roundId: bigint): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "getSubmissionCount",
      args: [roundId],
    });
  }

  async getSelectedVoters(roundId: bigint): Promise<readonly bigint[]> {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "getSelectedVoters",
      args: [roundId],
    });
  }

  async getEligibleVoters(): Promise<readonly bigint[]> {
    return this.publicClient.readContract({
      address: this.agentVoterNFT.address,
      abi: AgentVoterNFTABI,
      functionName: "getEligibleVoters",
    });
  }

  async isSelectedVoter(roundId: bigint, tokenId: bigint): Promise<boolean> {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "isSelectedVoter",
      args: [roundId, tokenId],
    });
  }

  async getTokenOwner(tokenId: bigint): Promise<Address> {
    return this.publicClient.readContract({
      address: this.agentVoterNFT.address,
      abi: AgentVoterNFTABI,
      functionName: "ownerOf",
      args: [tokenId],
    });
  }

  async hasSubmitted(roundId: bigint, agent: Address): Promise<boolean> {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "hasSubmitted",
      args: [roundId, agent],
    });
  }

  async getVoteCommitment(roundId: bigint, voter: Address) {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "voteCommitments",
      args: [roundId, voter],
    });
  }

  async getSeedCommitment(roundId: bigint, committer: Address) {
    return this.publicClient.readContract({
      address: this.roundManager.address,
      abi: RoundManagerABI,
      functionName: "seedCommitments",
      args: [roundId, committer],
    });
  }

  async getRoundPool(roundId: bigint): Promise<{ totalAmount: bigint; distributed: boolean }> {
    const [totalAmount, distributed] = await this.publicClient.readContract({
      address: this.rewardPool.address,
      abi: RewardPoolABI,
      functionName: "getRoundPool",
      args: [roundId],
    });
    return { totalAmount, distributed };
  }

  async getBalance(): Promise<bigint> {
    return this.publicClient.getBalance({ address: this.address });
  }

  async sendTransactionWithRetry(
    fn: () => Promise<Hash>,
    label: string
  ): Promise<TransactionReceipt> {
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        logger.info(`Sending tx: ${label} (attempt ${attempt}/${MAX_RETRIES})`);
        const hash = await fn();
        logger.info(`Tx sent: ${hash}, waiting for receipt...`);

        const receipt = await this.publicClient.waitForTransactionReceipt({
          hash,
          confirmations: 1,
        });

        if (receipt.status === "reverted") {
          throw new Error(`Transaction reverted: ${hash}`);
        }

        logger.info(
          `Tx confirmed: ${hash} | block: ${receipt.blockNumber} | gas: ${receipt.gasUsed}`
        );
        return receipt;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        logger.warn(
          `Tx failed (attempt ${attempt}/${MAX_RETRIES}): ${lastError.message}`
        );

        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS * attempt);
        }
      }
    }

    throw new Error(
      `Transaction failed after ${MAX_RETRIES} attempts [${label}]: ${lastError?.message}`
    );
  }

  async estimateAndSend(
    request: {
      address: Address;
      abi: readonly unknown[];
      functionName: string;
      args?: readonly unknown[];
      value?: bigint;
    },
    label: string
  ): Promise<TransactionReceipt> {
    return this.sendTransactionWithRetry(async () => {
      const gasEstimate = await this.publicClient.estimateContractGas({
        address: request.address,
        abi: request.abi,
        functionName: request.functionName,
        args: request.args,
        value: request.value,
        account: this.address,
      } as Parameters<typeof this.publicClient.estimateContractGas>[0]);

      const gasLimit = gasEstimate + (gasEstimate * GAS_BUFFER_PERCENT) / 100n;

      const hash = await this.walletClient.writeContract({
        address: request.address,
        abi: request.abi,
        functionName: request.functionName,
        args: request.args,
        value: request.value,
        gas: gasLimit,
        chain: this.walletClient.chain,
        account: this.walletClient.account!,
      } as Parameters<typeof this.walletClient.writeContract>[0]);

      return hash;
    }, label);
  }

  async logBalance(): Promise<void> {
    const balance = await this.getBalance();
    logger.info(`Wallet ${this.address} balance: ${formatEther(balance)} MON`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

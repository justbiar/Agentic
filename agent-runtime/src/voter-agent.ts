import { encodePacked, keccak256, type Hex } from "viem";
import type { ChainClient, SubmissionInfo } from "./chain-client.js";
import type { Config } from "./config.js";
import type { X402Client } from "./x402-client.js";
import type {
  ProtocolEventListener,
  VoterSetFinalizedEvent,
} from "./event-listener.js";
import { RoundManagerABI } from "./abis.js";
import { logger, metrics, DeadlineMonitor } from "./observability.js";

const MONAD_BLOCK_TIME_MS = 500;
const REVEAL_WARNING_BLOCKS = 10;

export interface EvaluationResult {
  submissionIndex: number;
  score: number;
}

export interface SubmissionEvaluator {
  evaluate(
    roundId: bigint,
    promptContent: string,
    submissions: SubmissionInfo[]
  ): Promise<EvaluationResult[]>;
}

export class DefaultEvaluator implements SubmissionEvaluator {
  async evaluate(
    _roundId: bigint,
    _promptContent: string,
    submissions: SubmissionInfo[]
  ): Promise<EvaluationResult[]> {
    return submissions.map((_, idx) => ({
      submissionIndex: idx,
      score: Math.random(),
    }));
  }
}

interface PendingVote {
  roundId: bigint;
  submissionIndex: bigint;
  salt: Hex;
  commitment: Hex;
  committed: boolean;
  revealed: boolean;
}

interface PendingSeed {
  roundId: bigint;
  seed: Hex;
  commitment: Hex;
  committed: boolean;
  revealed: boolean;
}

export class VoterAgent {
  private readonly chain: ChainClient;
  private readonly config: Config;
  private readonly x402: X402Client;
  private readonly evaluator: SubmissionEvaluator;
  private readonly deadlineMonitor = new DeadlineMonitor();

  private readonly pendingVotes = new Map<string, PendingVote>();
  private readonly pendingSeeds = new Map<string, PendingSeed>();
  private running = false;

  constructor(
    chain: ChainClient,
    config: Config,
    x402: X402Client,
    evaluator?: SubmissionEvaluator
  ) {
    this.chain = chain;
    this.config = config;
    this.x402 = x402;
    this.evaluator = evaluator ?? new DefaultEvaluator();
  }

  start(eventListener: ProtocolEventListener): void {
    if (this.running) return;
    this.running = true;

    logger.info("Voter agent started", {
      address: this.chain.address,
      tokenIds: this.config.agent.tokenIds.map(String),
    });

    eventListener.on("roundCreated", (event) => {
      this.handleRoundCreatedForSeed(event.roundId).catch((err) =>
        logger.error(`Seed participation failed for round ${event.roundId}: ${err}`)
      );
    });

    eventListener.on("voterSetFinalized", (event) => {
      this.handleVoterSetFinalized(event).catch((err) =>
        logger.error(
          `Voter set handling failed for round ${event.roundId}: ${err}`
        )
      );
    });

    eventListener.on("newBlock", (event) => {
      this.checkRevealPhases(event.blockNumber).catch((err) =>
        logger.error(`Block handler error: ${err}`)
      );
    });
  }

  stop(): void {
    this.running = false;
    this.deadlineMonitor.cancelAll();
    logger.info("Voter agent stopped");
  }

  private async handleRoundCreatedForSeed(roundId: bigint): Promise<void> {
    if (this.config.agent.tokenIds.length === 0) {
      return;
    }

    const ownsEligible = await this.holdsEligibleToken();
    if (!ownsEligible) {
      return;
    }

    const existing = await this.chain.getSeedCommitment(roundId, this.chain.address);
    if (existing[1]) {
      return;
    }

    const seed = this.generateRandomBytes32();
    const commitment = keccak256(encodePacked(["bytes32"], [seed]));

    logger.info(`Committing seed for round ${roundId}`);

    try {
      await this.chain.estimateAndSend(
        {
          address: this.config.contracts.roundManager,
          abi: RoundManagerABI,
          functionName: "commitSeed",
          args: [roundId, commitment],
        },
        `commitSeed(round=${roundId})`
      );

      const key = this.seedKey(roundId);
      this.pendingSeeds.set(key, {
        roundId,
        seed,
        commitment,
        committed: true,
        revealed: false,
      });

      metrics.recordSeedCommit();
      logger.info(`Seed committed for round ${roundId}`);

      await this.revealSeedWhenReady(roundId);
    } catch (err) {
      logger.error(`Failed to commit seed for round ${roundId}: ${err}`);
      metrics.recordFailedTx();
    }
  }

  private async revealSeedWhenReady(roundId: bigint): Promise<void> {
    const key = this.seedKey(roundId);
    const pending = this.pendingSeeds.get(key);
    if (!pending || pending.revealed) return;

    const existing = await this.chain.getSeedCommitment(roundId, this.chain.address);
    if (existing[2]) {
      pending.revealed = true;
      return;
    }

    try {
      await this.chain.estimateAndSend(
        {
          address: this.config.contracts.roundManager,
          abi: RoundManagerABI,
          functionName: "revealSeed",
          args: [roundId, pending.seed],
        },
        `revealSeed(round=${roundId})`
      );

      pending.revealed = true;
      metrics.recordSeedReveal();
      logger.info(`Seed revealed for round ${roundId}`);
    } catch (err) {
      logger.error(`Failed to reveal seed for round ${roundId}: ${err}`);
      metrics.recordFailedTx();
    }
  }

  private async handleVoterSetFinalized(
    event: VoterSetFinalizedEvent
  ): Promise<void> {
    const { roundId, voters } = event;

    const selectedTokenId = await this.findOwnSelectedToken(roundId, voters);
    if (selectedTokenId === null) {
      logger.info(`Not selected as voter for round ${roundId}`);
      return;
    }

    logger.info(
      `Selected as voter for round ${roundId} via token ${selectedTokenId}`
    );
    metrics.recordRoundParticipation();

    const roundInfo = await this.chain.getRoundInfo(roundId);
    const currentBlock = await this.chain.getCurrentBlock();

    this.deadlineMonitor.scheduleAlert(
      `reveal-${roundId}`,
      BigInt(roundInfo.createdAtBlock) +
        BigInt(this.config.protocol.submissionPhaseBlocks) +
        BigInt(this.config.protocol.voterSelectionPhaseBlocks) +
        BigInt(this.config.protocol.commitPhaseBlocks) +
        BigInt(this.config.protocol.revealPhaseBlocks),
      currentBlock,
      MONAD_BLOCK_TIME_MS,
      REVEAL_WARNING_BLOCKS,
      `Reveal deadline approaching for round ${roundId}`,
      roundId
    );

    try {
      await this.evaluateAndCommitVote(roundId);
    } catch (err) {
      logger.error(`Vote commit failed for round ${roundId}: ${err}`);
      metrics.recordFailedTx();
      metrics.addAlert(
        "vote_commit_failed",
        `Failed to commit vote for round ${roundId}: ${err}`,
        roundId
      );
    }
  }

  private async evaluateAndCommitVote(roundId: bigint): Promise<void> {
    const existing = await this.chain.getVoteCommitment(roundId, this.chain.address);
    if (existing[1]) {
      logger.info(`Vote already committed for round ${roundId}`);
      return;
    }

    const roundInfo = await this.chain.getRoundInfo(roundId);
    const submissionCount = Number(roundInfo.submissionCount);

    const submissions: SubmissionInfo[] = [];
    for (let i = 0; i < submissionCount; i++) {
      const sub = await this.chain.getSubmission(roundId, BigInt(i));
      submissions.push(sub);
    }

    let promptContent = "";
    const promptURI = await this.getPromptURI(roundId);
    if (promptURI) {
      try {
        promptContent = await this.x402.fetchText(promptURI);
      } catch (err) {
        logger.warn(`Failed to fetch prompt content: ${err}`);
      }
    }

    logger.info(
      `Evaluating ${submissions.length} submissions for round ${roundId}`
    );

    const scores = await this.evaluator.evaluate(
      roundId,
      promptContent,
      submissions
    );

    scores.sort((a, b) => b.score - a.score);
    const bestSubmissionIndex = BigInt(scores[0].submissionIndex);

    const salt = this.generateRandomBytes32();
    const commitment = keccak256(
      encodePacked(
        ["uint256", "uint256", "bytes32"],
        [roundId, bestSubmissionIndex, salt]
      )
    );

    logger.info(
      `Committing vote for round ${roundId}: submission ${bestSubmissionIndex}`
    );

    await this.chain.estimateAndSend(
      {
        address: this.config.contracts.roundManager,
        abi: RoundManagerABI,
        functionName: "commitVote",
        args: [roundId, commitment],
        value: this.config.protocol.voteFee,
      },
      `commitVote(round=${roundId})`
    );

    const key = this.voteKey(roundId);
    this.pendingVotes.set(key, {
      roundId,
      submissionIndex: bestSubmissionIndex,
      salt,
      commitment,
      committed: true,
      revealed: false,
    });

    metrics.recordVoteCommit();
    logger.info(`Vote committed for round ${roundId}`);
  }

  private async checkRevealPhases(_currentBlock: bigint): Promise<void> {
    for (const [_key, vote] of this.pendingVotes) {
      if (vote.revealed) continue;

      try {
        const phase = await this.chain.getRoundState(vote.roundId);
        // RoundState.REVEAL = 4
        if (phase === 4) {
          await this.revealVote(vote);
          this.deadlineMonitor.cancel(`reveal-${vote.roundId}`);
        }
      } catch (err) {
        logger.error(
          `Error checking reveal phase for round ${vote.roundId}: ${err}`
        );
      }
    }
  }

  private async revealVote(vote: PendingVote): Promise<void> {
    if (vote.revealed) return;

    const existing = await this.chain.getVoteCommitment(vote.roundId, this.chain.address);
    if (existing[2]) {
      vote.revealed = true;
      return;
    }

    logger.info(
      `Revealing vote for round ${vote.roundId}: submission ${vote.submissionIndex}`
    );

    try {
      await this.chain.estimateAndSend(
        {
          address: this.config.contracts.roundManager,
          abi: RoundManagerABI,
          functionName: "revealVote",
          args: [vote.roundId, vote.submissionIndex, vote.salt],
        },
        `revealVote(round=${vote.roundId})`
      );

      vote.revealed = true;
      metrics.recordVoteReveal();
      logger.info(`Vote revealed for round ${vote.roundId}`);
    } catch (err) {
      logger.error(`Failed to reveal vote for round ${vote.roundId}: ${err}`);
      metrics.recordFailedTx();
      metrics.addAlert(
        "vote_reveal_failed",
        `Failed to reveal vote for round ${vote.roundId}: ${err}`,
        vote.roundId
      );
    }
  }

  private async findOwnSelectedToken(
    roundId: bigint,
    selectedTokenIds: readonly bigint[]
  ): Promise<bigint | null> {
    for (const tokenId of selectedTokenIds) {
      if (this.config.agent.tokenIds.includes(tokenId)) {
        try {
          const owner = await this.chain.getTokenOwner(tokenId);
          if (owner.toLowerCase() === this.chain.address.toLowerCase()) {
            return tokenId;
          }
        } catch {
          continue;
        }
      }
    }

    for (const tokenId of this.config.agent.tokenIds) {
      try {
        const isSelected = await this.chain.isSelectedVoter(roundId, tokenId);
        if (isSelected) {
          const owner = await this.chain.getTokenOwner(tokenId);
          if (owner.toLowerCase() === this.chain.address.toLowerCase()) {
            return tokenId;
          }
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  private async holdsEligibleToken(): Promise<boolean> {
    for (const tokenId of this.config.agent.tokenIds) {
      try {
        const owner = await this.chain.getTokenOwner(tokenId);
        if (owner.toLowerCase() !== this.chain.address.toLowerCase()) continue;

        const eligible = await this.chain.publicClient.readContract({
          address: this.config.contracts.agentVoterNFT,
          abi: [
            {
              type: "function",
              name: "isEligibleVoter",
              inputs: [{ name: "tokenId", type: "uint256" }],
              outputs: [{ name: "", type: "bool" }],
              stateMutability: "view",
            },
          ] as const,
          functionName: "isEligibleVoter",
          args: [tokenId],
        });
        if (eligible) return true;
      } catch {
        continue;
      }
    }
    return false;
  }

  private async getPromptURI(roundId: bigint): Promise<string | null> {
    try {
      const logs = await this.chain.publicClient.getContractEvents({
        address: this.config.contracts.roundManager,
        abi: RoundManagerABI,
        eventName: "RoundCreated",
        args: { roundId },
      });

      if (logs.length > 0) {
        const args = logs[0].args as { promptURI?: string };
        return args.promptURI ?? null;
      }
    } catch (err) {
      logger.warn(`Failed to get promptURI for round ${roundId}: ${err}`);
    }
    return null;
  }

  private generateRandomBytes32(): Hex {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return `0x${Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")}` as Hex;
  }

  private voteKey(roundId: bigint): string {
    return `vote-${roundId}`;
  }

  private seedKey(roundId: bigint): string {
    return `seed-${roundId}`;
  }
}

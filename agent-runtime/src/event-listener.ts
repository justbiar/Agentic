import { EventEmitter } from "node:events";
import type { Address, Log } from "viem";
import { RoundManagerABI } from "./abis.js";
import type { ChainClient } from "./chain-client.js";
import type { Config } from "./config.js";
import { logger } from "./observability.js";

export interface RoundCreatedEvent {
  roundId: bigint;
  creator: Address;
  promptURI: string;
  blockNumber: bigint;
}

export interface ResponseSubmittedEvent {
  roundId: bigint;
  submissionIndex: bigint;
  agent: Address;
  blockNumber: bigint;
}

export interface VoterSetFinalizedEvent {
  roundId: bigint;
  voters: readonly bigint[];
  blockNumber: bigint;
}

export interface VoteCommittedEvent {
  roundId: bigint;
  voter: Address;
  blockNumber: bigint;
}

export interface VoteRevealedEvent {
  roundId: bigint;
  voter: Address;
  submissionIndex: bigint;
  blockNumber: bigint;
}

export interface RoundFinalizedEvent {
  roundId: bigint;
  winnerSubmissionIndex: bigint;
  winnerAgent: Address;
  blockNumber: bigint;
}

export interface RoundCancelledEvent {
  roundId: bigint;
  reason: string;
  blockNumber: bigint;
}

export interface BlockProgressionEvent {
  blockNumber: bigint;
}

export interface ProtocolEvents {
  roundCreated: [RoundCreatedEvent];
  responseSubmitted: [ResponseSubmittedEvent];
  voterSetFinalized: [VoterSetFinalizedEvent];
  voteCommitted: [VoteCommittedEvent];
  voteRevealed: [VoteRevealedEvent];
  roundFinalized: [RoundFinalizedEvent];
  roundCancelled: [RoundCancelledEvent];
  newBlock: [BlockProgressionEvent];
}

export class ProtocolEventListener extends EventEmitter<ProtocolEvents> {
  private readonly chain: ChainClient;
  private readonly config: Config;
  private unwatchers: Array<() => void> = [];
  private running = false;

  constructor(chain: ChainClient, config: Config) {
    super();
    this.chain = chain;
    this.config = config;
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    logger.info("Starting protocol event listener...");

    this.watchRoundCreated();
    this.watchResponseSubmitted();
    this.watchVoterSetFinalized();
    this.watchVoteCommitted();
    this.watchVoteRevealed();
    this.watchRoundFinalized();
    this.watchRoundCancelled();
    this.watchBlocks();

    logger.info("Event listener started, watching all protocol events");
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    for (const unwatch of this.unwatchers) {
      try {
        unwatch();
      } catch {
        // best effort cleanup
      }
    }
    this.unwatchers = [];
    logger.info("Event listener stopped");
  }

  private watchRoundCreated(): void {
    const unwatch = this.chain.publicClient.watchContractEvent({
      address: this.config.contracts.roundManager,
      abi: RoundManagerABI,
      eventName: "RoundCreated",
      onLogs: (logs) => {
        for (const log of logs) {
          const event = this.decodeRoundCreated(log);
          if (event) {
            logger.info(
              `[Event] RoundCreated: round=${event.roundId} creator=${event.creator}`
            );
            this.emit("roundCreated", event);
          }
        }
      },
      onError: (error) => {
        logger.error(`Error watching RoundCreated: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  private watchResponseSubmitted(): void {
    const unwatch = this.chain.publicClient.watchContractEvent({
      address: this.config.contracts.roundManager,
      abi: RoundManagerABI,
      eventName: "ResponseSubmitted",
      onLogs: (logs) => {
        for (const log of logs) {
          const event = this.decodeResponseSubmitted(log);
          if (event) {
            logger.info(
              `[Event] ResponseSubmitted: round=${event.roundId} idx=${event.submissionIndex} agent=${event.agent}`
            );
            this.emit("responseSubmitted", event);
          }
        }
      },
      onError: (error) => {
        logger.error(`Error watching ResponseSubmitted: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  private watchVoterSetFinalized(): void {
    const unwatch = this.chain.publicClient.watchContractEvent({
      address: this.config.contracts.roundManager,
      abi: RoundManagerABI,
      eventName: "VoterSetFinalized",
      onLogs: (logs) => {
        for (const log of logs) {
          const event = this.decodeVoterSetFinalized(log);
          if (event) {
            logger.info(
              `[Event] VoterSetFinalized: round=${event.roundId} voters=[${event.voters.join(",")}]`
            );
            this.emit("voterSetFinalized", event);
          }
        }
      },
      onError: (error) => {
        logger.error(`Error watching VoterSetFinalized: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  private watchVoteCommitted(): void {
    const unwatch = this.chain.publicClient.watchContractEvent({
      address: this.config.contracts.roundManager,
      abi: RoundManagerABI,
      eventName: "VoteCommitted",
      onLogs: (logs) => {
        for (const log of logs) {
          const event = this.decodeVoteCommitted(log);
          if (event) {
            logger.info(
              `[Event] VoteCommitted: round=${event.roundId} voter=${event.voter}`
            );
            this.emit("voteCommitted", event);
          }
        }
      },
      onError: (error) => {
        logger.error(`Error watching VoteCommitted: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  private watchVoteRevealed(): void {
    const unwatch = this.chain.publicClient.watchContractEvent({
      address: this.config.contracts.roundManager,
      abi: RoundManagerABI,
      eventName: "VoteRevealed",
      onLogs: (logs) => {
        for (const log of logs) {
          const event = this.decodeVoteRevealed(log);
          if (event) {
            logger.info(
              `[Event] VoteRevealed: round=${event.roundId} voter=${event.voter} idx=${event.submissionIndex}`
            );
            this.emit("voteRevealed", event);
          }
        }
      },
      onError: (error) => {
        logger.error(`Error watching VoteRevealed: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  private watchRoundFinalized(): void {
    const unwatch = this.chain.publicClient.watchContractEvent({
      address: this.config.contracts.roundManager,
      abi: RoundManagerABI,
      eventName: "RoundFinalized",
      onLogs: (logs) => {
        for (const log of logs) {
          const event = this.decodeRoundFinalized(log);
          if (event) {
            logger.info(
              `[Event] RoundFinalized: round=${event.roundId} winner=${event.winnerAgent}`
            );
            this.emit("roundFinalized", event);
          }
        }
      },
      onError: (error) => {
        logger.error(`Error watching RoundFinalized: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  private watchRoundCancelled(): void {
    const unwatch = this.chain.publicClient.watchContractEvent({
      address: this.config.contracts.roundManager,
      abi: RoundManagerABI,
      eventName: "RoundCancelled",
      onLogs: (logs) => {
        for (const log of logs) {
          const event = this.decodeRoundCancelled(log);
          if (event) {
            logger.info(
              `[Event] RoundCancelled: round=${event.roundId} reason="${event.reason}"`
            );
            this.emit("roundCancelled", event);
          }
        }
      },
      onError: (error) => {
        logger.error(`Error watching RoundCancelled: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  private watchBlocks(): void {
    const unwatch = this.chain.publicClient.watchBlockNumber({
      onBlockNumber: (blockNumber) => {
        this.emit("newBlock", { blockNumber });
      },
      onError: (error) => {
        logger.error(`Error watching blocks: ${error.message}`);
      },
    });
    this.unwatchers.push(unwatch);
  }

  // Typed event decoders pulling args from viem's decoded log format
  private decodeRoundCreated(log: Log): RoundCreatedEvent | null {
    const l = log as Log & {
      args?: { roundId?: bigint; creator?: Address; promptURI?: string };
    };
    if (!l.args?.roundId || !l.args.creator || l.args.promptURI === undefined) return null;
    return {
      roundId: l.args.roundId,
      creator: l.args.creator,
      promptURI: l.args.promptURI,
      blockNumber: log.blockNumber ?? 0n,
    };
  }

  private decodeResponseSubmitted(log: Log): ResponseSubmittedEvent | null {
    const l = log as Log & {
      args?: { roundId?: bigint; submissionIndex?: bigint; agent?: Address };
    };
    if (!l.args?.roundId || l.args.submissionIndex === undefined || !l.args.agent)
      return null;
    return {
      roundId: l.args.roundId,
      submissionIndex: l.args.submissionIndex,
      agent: l.args.agent,
      blockNumber: log.blockNumber ?? 0n,
    };
  }

  private decodeVoterSetFinalized(log: Log): VoterSetFinalizedEvent | null {
    const l = log as Log & {
      args?: { roundId?: bigint; voters?: readonly bigint[] };
    };
    if (!l.args?.roundId || !l.args.voters) return null;
    return {
      roundId: l.args.roundId,
      voters: l.args.voters,
      blockNumber: log.blockNumber ?? 0n,
    };
  }

  private decodeVoteCommitted(log: Log): VoteCommittedEvent | null {
    const l = log as Log & {
      args?: { roundId?: bigint; voter?: Address };
    };
    if (!l.args?.roundId || !l.args.voter) return null;
    return {
      roundId: l.args.roundId,
      voter: l.args.voter,
      blockNumber: log.blockNumber ?? 0n,
    };
  }

  private decodeVoteRevealed(log: Log): VoteRevealedEvent | null {
    const l = log as Log & {
      args?: { roundId?: bigint; voter?: Address; submissionIndex?: bigint };
    };
    if (!l.args?.roundId || !l.args.voter || l.args.submissionIndex === undefined)
      return null;
    return {
      roundId: l.args.roundId,
      voter: l.args.voter,
      submissionIndex: l.args.submissionIndex,
      blockNumber: log.blockNumber ?? 0n,
    };
  }

  private decodeRoundFinalized(log: Log): RoundFinalizedEvent | null {
    const l = log as Log & {
      args?: {
        roundId?: bigint;
        winnerSubmissionIndex?: bigint;
        winnerAgent?: Address;
      };
    };
    if (
      !l.args?.roundId ||
      l.args.winnerSubmissionIndex === undefined ||
      !l.args.winnerAgent
    )
      return null;
    return {
      roundId: l.args.roundId,
      winnerSubmissionIndex: l.args.winnerSubmissionIndex,
      winnerAgent: l.args.winnerAgent,
      blockNumber: log.blockNumber ?? 0n,
    };
  }

  private decodeRoundCancelled(log: Log): RoundCancelledEvent | null {
    const l = log as Log & {
      args?: { roundId?: bigint; reason?: string };
    };
    if (!l.args?.roundId || l.args.reason === undefined) return null;
    return {
      roundId: l.args.roundId,
      reason: l.args.reason,
      blockNumber: log.blockNumber ?? 0n,
    };
  }
}

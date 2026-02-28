import { keccak256, toBytes, type Hex } from "viem";
import type { ChainClient } from "./chain-client.js";
import type { Config } from "./config.js";
import type { X402Client } from "./x402-client.js";
import type { ProtocolEventListener, RoundCreatedEvent } from "./event-listener.js";
import { RoundManagerABI } from "./abis.js";
import { logger, metrics } from "./observability.js";

export interface GeneratedResponse {
  content: string;
  contentURI: string;
  contentHash: Hex;
}

export interface ResponseGenerator {
  generate(roundId: bigint, promptContent: string): Promise<GeneratedResponse>;
}

export interface ContentUploader {
  upload(content: string): Promise<string>;
}

export class PlaceholderGenerator implements ResponseGenerator {
  private readonly uploader: ContentUploader;

  constructor(uploader: ContentUploader) {
    this.uploader = uploader;
  }

  async generate(roundId: bigint, promptContent: string): Promise<GeneratedResponse> {
    const content = [
      `Response to round ${roundId}`,
      `Prompt: ${promptContent.slice(0, 200)}`,
      `Generated at: ${new Date().toISOString()}`,
      `Agent response content goes here.`,
    ].join("\n");

    const contentHash = keccak256(toBytes(content));
    const contentURI = await this.uploader.upload(content);

    return { content, contentURI, contentHash };
  }
}

export class InMemoryUploader implements ContentUploader {
  private readonly store = new Map<string, string>();
  private counter = 0;

  async upload(content: string): Promise<string> {
    const id = `inmemory://${++this.counter}`;
    this.store.set(id, content);
    return id;
  }

  get(uri: string): string | undefined {
    return this.store.get(uri);
  }
}

export interface RoundStrategy {
  shouldEnter(
    roundId: bigint,
    poolSize: bigint,
    submissionCount: number,
    submissionFee: bigint
  ): Promise<boolean>;
}

export class DefaultStrategy implements RoundStrategy {
  private readonly minPoolSize: bigint;
  private readonly maxSubmissions: number;

  constructor(minPoolSize = 0n, maxSubmissions = 50) {
    this.minPoolSize = minPoolSize;
    this.maxSubmissions = maxSubmissions;
  }

  async shouldEnter(
    _roundId: bigint,
    poolSize: bigint,
    submissionCount: number,
    _submissionFee: bigint
  ): Promise<boolean> {
    if (poolSize < this.minPoolSize) {
      return false;
    }

    if (submissionCount >= this.maxSubmissions) {
      return false;
    }

    return true;
  }
}

export class CompetitorAgent {
  private readonly chain: ChainClient;
  private readonly config: Config;
  private readonly x402: X402Client;
  private readonly generator: ResponseGenerator;
  private readonly strategy: RoundStrategy;
  private running = false;

  private readonly activeRounds = new Set<string>();

  constructor(
    chain: ChainClient,
    config: Config,
    x402: X402Client,
    generator?: ResponseGenerator,
    strategy?: RoundStrategy
  ) {
    this.chain = chain;
    this.config = config;
    this.x402 = x402;
    this.generator = generator ?? new PlaceholderGenerator(new InMemoryUploader());
    this.strategy = strategy ?? new DefaultStrategy();
  }

  start(eventListener: ProtocolEventListener): void {
    if (this.running) return;
    this.running = true;

    logger.info("Competitor agent started", { address: this.chain.address });

    eventListener.on("roundCreated", (event) => {
      this.handleRoundCreated(event).catch((err) =>
        logger.error(`Competitor handler failed for round ${event.roundId}: ${err}`)
      );
    });
  }

  stop(): void {
    this.running = false;
    logger.info("Competitor agent stopped");
  }

  private async handleRoundCreated(event: RoundCreatedEvent): Promise<void> {
    const { roundId, promptURI } = event;
    const roundKey = roundId.toString();

    if (this.activeRounds.has(roundKey)) {
      return;
    }
    this.activeRounds.add(roundKey);

    try {
      const alreadySubmitted = await this.chain.hasSubmitted(
        roundId,
        this.chain.address
      );
      if (alreadySubmitted) {
        logger.info(`Already submitted to round ${roundId}, skipping`);
        return;
      }

      const roundInfo = await this.chain.getRoundInfo(roundId);
      const pool = await this.chain.getRoundPool(roundId);

      const shouldEnter = await this.strategy.shouldEnter(
        roundId,
        pool.totalAmount,
        roundInfo.submissionCount,
        this.config.protocol.submissionFee
      );

      if (!shouldEnter) {
        logger.info(`Strategy decided to skip round ${roundId}`);
        return;
      }

      let promptContent = "";
      if (promptURI) {
        try {
          promptContent = await this.x402.fetchText(promptURI);
          logger.info(
            `Fetched prompt for round ${roundId} (${promptContent.length} chars)`
          );
        } catch (err) {
          logger.warn(`Failed to fetch prompt for round ${roundId}: ${err}`);
        }
      }

      logger.info(`Generating response for round ${roundId}`);
      const response = await this.generator.generate(roundId, promptContent);

      logger.info(
        `Submitting response for round ${roundId}: URI=${response.contentURI}`
      );

      await this.chain.estimateAndSend(
        {
          address: this.config.contracts.roundManager,
          abi: RoundManagerABI,
          functionName: "submitResponse",
          args: [roundId, response.contentURI, response.contentHash],
          value: this.config.protocol.submissionFee,
        },
        `submitResponse(round=${roundId})`
      );

      metrics.recordSubmission();
      metrics.recordRoundParticipation();
      logger.info(`Response submitted for round ${roundId}`);
    } catch (err) {
      logger.error(`Failed to submit response for round ${roundId}: ${err}`);
      metrics.recordFailedTx();
    } finally {
      this.activeRounds.delete(roundKey);
    }
  }
}

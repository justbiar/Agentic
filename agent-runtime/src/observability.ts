import { createServer, type Server } from "node:http";
import winston from "winston";
import { formatEther } from "viem";

let _logLevel = "info";

export function setLogLevel(level: string): void {
  _logLevel = level;
  logger.level = level;
}

export const logger = winston.createLogger({
  level: _logLevel,
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: "agent-runtime" },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length > 1
            ? ` ${JSON.stringify(meta, (_key, value) =>
                typeof value === "bigint" ? value.toString() : (value as unknown)
              )}`
            : "";
          return `${timestamp as string} [${level}] ${message as string}${metaStr}`;
        })
      ),
    }),
  ],
});

interface X402PaymentRecord {
  timestamp: number;
  amount: bigint;
  url: string;
}

interface AlertRecord {
  timestamp: number;
  type: string;
  message: string;
  roundId?: bigint;
}

class Metrics {
  roundsParticipated = 0;
  roundsCreated = 0;
  votesCommitted = 0;
  votesRevealed = 0;
  seedsCommitted = 0;
  seedsRevealed = 0;
  submissionsMade = 0;
  rewardsEarned = 0n;
  failedTransactions = 0;
  x402PaymentsTotal = 0n;
  x402PaymentCount = 0;

  private readonly x402Payments: X402PaymentRecord[] = [];
  private readonly alerts: AlertRecord[] = [];
  private startedAt = Date.now();

  recordRoundParticipation(): void {
    this.roundsParticipated++;
    logger.info("Metric: round participated", {
      total: this.roundsParticipated,
    });
  }

  recordVoteCommit(): void {
    this.votesCommitted++;
  }

  recordVoteReveal(): void {
    this.votesRevealed++;
  }

  recordSeedCommit(): void {
    this.seedsCommitted++;
  }

  recordSeedReveal(): void {
    this.seedsRevealed++;
  }

  recordSubmission(): void {
    this.submissionsMade++;
  }

  recordReward(amount: bigint): void {
    this.rewardsEarned += amount;
    logger.info("Metric: reward earned", {
      amount: formatEther(amount),
      total: formatEther(this.rewardsEarned),
    });
  }

  recordFailedTx(): void {
    this.failedTransactions++;
  }

  recordX402Payment(amount: bigint, url: string): void {
    this.x402PaymentsTotal += amount;
    this.x402PaymentCount++;
    this.x402Payments.push({ timestamp: Date.now(), amount, url });
    logger.info("Metric: x402 payment", {
      amount: formatEther(amount),
      url,
      total: formatEther(this.x402PaymentsTotal),
    });
  }

  addAlert(type: string, message: string, roundId?: bigint): void {
    const alert: AlertRecord = { timestamp: Date.now(), type, message, roundId };
    this.alerts.push(alert);

    if (this.alerts.length > 1000) {
      this.alerts.splice(0, this.alerts.length - 500);
    }

    logger.warn(`ALERT [${type}]: ${message}`, {
      roundId: roundId?.toString(),
    });
  }

  getSnapshot() {
    return {
      uptime_ms: Date.now() - this.startedAt,
      rounds_participated: this.roundsParticipated,
      rounds_created: this.roundsCreated,
      votes_committed: this.votesCommitted,
      votes_revealed: this.votesRevealed,
      seeds_committed: this.seedsCommitted,
      seeds_revealed: this.seedsRevealed,
      submissions_made: this.submissionsMade,
      rewards_earned_mon: formatEther(this.rewardsEarned),
      failed_transactions: this.failedTransactions,
      x402_payments_total_mon: formatEther(this.x402PaymentsTotal),
      x402_payment_count: this.x402PaymentCount,
      recent_alerts: this.alerts.slice(-20).map((a) => ({
        ...a,
        roundId: a.roundId?.toString(),
      })),
    };
  }
}

export const metrics = new Metrics();

export class HealthServer {
  private server: Server | null = null;
  private readonly port: number;
  private healthy = true;

  constructor(port: number) {
    this.port = port;
  }

  setHealthy(healthy: boolean): void {
    this.healthy = healthy;
  }

  start(): void {
    this.server = createServer((req, res) => {
      if (req.url === "/health" && req.method === "GET") {
        const status = this.healthy ? 200 : 503;
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: this.healthy ? "ok" : "unhealthy" }));
        return;
      }

      if (req.url === "/metrics" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify(metrics.getSnapshot(), (_key, value) =>
            typeof value === "bigint" ? value.toString() : (value as unknown)
          )
        );
        return;
      }

      res.writeHead(404);
      res.end();
    });

    this.server.listen(this.port, () => {
      logger.info(`Health server listening on port ${this.port}`);
    });
  }

  stop(): void {
    this.server?.close();
    this.server = null;
  }
}

export class DeadlineMonitor {
  private readonly timers = new Map<string, NodeJS.Timeout>();

  scheduleAlert(
    key: string,
    deadlineBlock: bigint,
    currentBlock: bigint,
    blockTimeMs: number,
    warningBlocksBefore: number,
    message: string,
    roundId?: bigint
  ): void {
    this.cancel(key);

    const blocksUntilDeadline = deadlineBlock - currentBlock;
    const blocksUntilWarning =
      blocksUntilDeadline - BigInt(warningBlocksBefore);

    if (blocksUntilWarning <= 0n) {
      metrics.addAlert("deadline_imminent", message, roundId);
      return;
    }

    const delayMs = Number(blocksUntilWarning) * blockTimeMs;

    const timer = setTimeout(() => {
      metrics.addAlert("deadline_approaching", message, roundId);
      this.timers.delete(key);
    }, delayMs);

    this.timers.set(key, timer);
  }

  cancel(key: string): void {
    const existing = this.timers.get(key);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(key);
    }
  }

  cancelAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}

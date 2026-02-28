import { type Address, type Hash, parseEther, isAddress } from "viem";
import type { ChainClient } from "./chain-client.js";
import type { X402Config } from "./config.js";
import { logger, metrics } from "./observability.js";

interface PaymentRequirements {
  paymentAddress: Address;
  paymentAmount: bigint;
  paymentToken: Address | null;
}

interface RateLimitState {
  timestamps: number[];
}

export class X402Client {
  private readonly chain: ChainClient;
  private readonly config: X402Config;
  private dailySpent = 0n;
  private dailyResetTimestamp: number;
  private readonly rateLimit: RateLimitState = { timestamps: [] };

  constructor(chain: ChainClient, config: X402Config) {
    this.chain = chain;
    this.config = config;
    this.dailyResetTimestamp = this.startOfNextDay();
  }

  async fetch(url: string, init?: RequestInit): Promise<Response> {
    this.enforceRateLimit();

    const response = await globalThis.fetch(url, init);

    if (response.status !== 402) {
      return response;
    }

    logger.info(`Received 402 Payment Required from ${url}`);

    const requirements = this.parsePaymentRequirements(response);
    this.validatePaymentLimits(requirements, url);

    const txHash = await this.executePayment(requirements);
    logger.info(
      `Payment executed: ${txHash} to ${requirements.paymentAddress} for ${requirements.paymentAmount}`
    );

    metrics.recordX402Payment(requirements.paymentAmount, url);

    const retryHeaders = new Headers(init?.headers);
    retryHeaders.set("X-Payment-Tx", txHash);

    const retryResponse = await globalThis.fetch(url, {
      ...init,
      headers: retryHeaders,
    });

    if (retryResponse.status === 402) {
      throw new X402PaymentError(
        `Payment accepted but resource still requires payment: ${url}`,
        txHash
      );
    }

    return retryResponse;
  }

  async fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set("Accept", "application/json");

    const response = await this.fetch(url, { ...init, headers });

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} from ${url}: ${await response.text()}`
      );
    }

    return response.json() as Promise<T>;
  }

  async fetchText(url: string, init?: RequestInit): Promise<string> {
    const response = await this.fetch(url, init);

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} from ${url}: ${await response.text()}`
      );
    }

    return response.text();
  }

  getDailySpent(): bigint {
    this.checkDailyReset();
    return this.dailySpent;
  }

  getRemainingDailyBudget(): bigint {
    this.checkDailyReset();
    const remaining = this.config.dailySpendLimit - this.dailySpent;
    return remaining > 0n ? remaining : 0n;
  }

  private parsePaymentRequirements(response: Response): PaymentRequirements {
    const addressHeader = response.headers.get("X-Payment-Address");
    const amountHeader = response.headers.get("X-Payment-Amount");
    const tokenHeader = response.headers.get("X-Payment-Token");

    if (!addressHeader || !isAddress(addressHeader)) {
      throw new X402PaymentError(
        `Invalid or missing X-Payment-Address header: ${addressHeader}`,
        null
      );
    }

    if (!amountHeader) {
      throw new X402PaymentError("Missing X-Payment-Amount header", null);
    }

    let paymentAmount: bigint;
    try {
      paymentAmount = amountHeader.includes(".")
        ? parseEther(amountHeader)
        : BigInt(amountHeader);
    } catch {
      throw new X402PaymentError(
        `Invalid X-Payment-Amount: ${amountHeader}`,
        null
      );
    }

    const paymentToken =
      tokenHeader && isAddress(tokenHeader) ? (tokenHeader as Address) : null;

    return {
      paymentAddress: addressHeader as Address,
      paymentAmount,
      paymentToken,
    };
  }

  private validatePaymentLimits(
    requirements: PaymentRequirements,
    url: string
  ): void {
    if (requirements.paymentAmount > this.config.maxSpendPerRequest) {
      throw new X402PaymentError(
        `Payment amount ${requirements.paymentAmount} exceeds per-request limit ${this.config.maxSpendPerRequest} for ${url}`,
        null
      );
    }

    this.checkDailyReset();

    if (
      this.dailySpent + requirements.paymentAmount >
      this.config.dailySpendLimit
    ) {
      throw new X402PaymentError(
        `Payment would exceed daily spend limit. Spent: ${this.dailySpent}, Requested: ${requirements.paymentAmount}, Limit: ${this.config.dailySpendLimit}`,
        null
      );
    }
  }

  private async executePayment(
    requirements: PaymentRequirements
  ): Promise<Hash> {
    if (requirements.paymentToken) {
      return this.executeERC20Payment(requirements);
    }
    return this.executeNativePayment(requirements);
  }

  private async executeNativePayment(
    requirements: PaymentRequirements
  ): Promise<Hash> {
    const hash = await this.chain.walletClient.sendTransaction({
      to: requirements.paymentAddress,
      value: requirements.paymentAmount,
      chain: this.chain.walletClient.chain,
      account: this.chain.walletClient.account!,
    });

    await this.chain.publicClient.waitForTransactionReceipt({
      hash,
      confirmations: 1,
    });

    this.dailySpent += requirements.paymentAmount;
    return hash;
  }

  private async executeERC20Payment(
    requirements: PaymentRequirements
  ): Promise<Hash> {
    const erc20Abi = [
      {
        type: "function" as const,
        name: "transfer" as const,
        inputs: [
          { name: "to" as const, type: "address" as const },
          { name: "amount" as const, type: "uint256" as const },
        ],
        outputs: [{ name: "" as const, type: "bool" as const }],
        stateMutability: "nonpayable" as const,
      },
    ];

    const transferHash = await this.chain.walletClient.writeContract({
      address: requirements.paymentToken!,
      abi: erc20Abi,
      functionName: "transfer",
      args: [requirements.paymentAddress, requirements.paymentAmount],
      chain: this.chain.walletClient.chain,
      account: this.chain.walletClient.account!,
    });

    await this.chain.publicClient.waitForTransactionReceipt({
      hash: transferHash,
      confirmations: 1,
    });

    this.dailySpent += requirements.paymentAmount;
    return transferHash;
  }

  private enforceRateLimit(): void {
    const now = Date.now();
    const windowStart = now - 60_000;
    this.rateLimit.timestamps = this.rateLimit.timestamps.filter(
      (t) => t > windowStart
    );

    if (this.rateLimit.timestamps.length >= this.config.rateLimitPerMinute) {
      throw new X402RateLimitError(
        `Rate limit exceeded: ${this.config.rateLimitPerMinute} requests/minute`
      );
    }

    this.rateLimit.timestamps.push(now);
  }

  private checkDailyReset(): void {
    const now = Date.now();
    if (now >= this.dailyResetTimestamp) {
      this.dailySpent = 0n;
      this.dailyResetTimestamp = this.startOfNextDay();
      logger.info("Daily x402 spend counter reset");
    }
  }

  private startOfNextDay(): number {
    const now = new Date();
    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    );
    return tomorrow.getTime();
  }
}

export class X402PaymentError extends Error {
  readonly txHash: Hash | null;

  constructor(message: string, txHash: Hash | null) {
    super(message);
    this.name = "X402PaymentError";
    this.txHash = txHash;
  }
}

export class X402RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "X402RateLimitError";
  }
}

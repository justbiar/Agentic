import "dotenv/config";
import { loadConfig } from "./config.js";
import { ChainClient } from "./chain-client.js";
import { ProtocolEventListener } from "./event-listener.js";
import { X402Client } from "./x402-client.js";
import { VoterAgent } from "./voter-agent.js";
import { CompetitorAgent } from "./competitor-agent.js";
import { logger, setLogLevel, HealthServer, metrics } from "./observability.js";

async function main(): Promise<void> {
  logger.info("Loading configuration...");
  const config = loadConfig();
  setLogLevel(config.observability.logLevel);

  logger.info("Initializing chain client...");
  const chain = ChainClient.create(config);
  await chain.logBalance();

  const eventListener = new ProtocolEventListener(chain, config);
  const x402 = new X402Client(chain, config.x402);

  let voterAgent: VoterAgent | undefined;
  let competitorAgent: CompetitorAgent | undefined;

  const mode = config.agent.mode;
  logger.info(`Agent mode: ${mode}`);

  if (mode === "voter" || mode === "both") {
    voterAgent = new VoterAgent(chain, config, x402);
    voterAgent.start(eventListener);
    logger.info("Voter agent initialized");
  }

  if (mode === "competitor" || mode === "both") {
    competitorAgent = new CompetitorAgent(chain, config, x402);
    competitorAgent.start(eventListener);
    logger.info("Competitor agent initialized");
  }

  eventListener.start();

  let healthServer: HealthServer | undefined;
  if (config.observability.metricsEnabled) {
    healthServer = new HealthServer(config.observability.healthPort);
    healthServer.start();
  }

  const roundCount = await chain.getRoundCount();
  logger.info(`Current round count: ${roundCount}`);

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);

    eventListener.stop();
    voterAgent?.stop();
    competitorAgent?.stop();
    healthServer?.stop();

    logger.info("Shutdown complete", metrics.getSnapshot());
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  process.on("uncaughtException", (err) => {
    logger.error(`Uncaught exception: ${err.message}`, { stack: err.stack });
    healthServer?.setHealthy(false);
  });

  process.on("unhandledRejection", (reason) => {
    logger.error(`Unhandled rejection: ${reason}`);
    healthServer?.setHealthy(false);
  });

  logger.info("Agent runtime is running. Waiting for events...");
}

main().catch((err) => {
  logger.error(`Fatal error: ${err}`);
  process.exit(1);
});

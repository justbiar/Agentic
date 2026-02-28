import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { http, defineChain } from "viem";

const anvil = defineChain({
  id: 31337,
  name: "Anvil Local",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
  testnet: true,
});

export const config = getDefaultConfig({
  appName: "Agentic Protocol",
  projectId: "agentic-local-dev",
  chains: [anvil],
  transports: { [anvil.id]: http() },
  ssr: true,
});

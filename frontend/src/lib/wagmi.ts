import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { http, defineChain } from "viem";

const anvil = defineChain({
  id: 31337,
  name: "Anvil Local",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
  testnet: true,
});

const monadTestnet = defineChain({
  id: 10143,
  name: "Monad Testnet",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpcUrls: { default: { http: ["https://testnet-rpc.monad.xyz"] } },
  blockExplorers: {
    default: { name: 'Monad Testnet Explorer', url: 'https://testnet.monadexplorer.com' },
  },
  testnet: true,
});

export const config = getDefaultConfig({
  appName: "Agentic Protocol",
  projectId: "agentic-local-dev",
  chains: [monadTestnet, anvil],
  transports: { 
    [monadTestnet.id]: http(),
    [anvil.id]: http() 
  },
  ssr: true,
});

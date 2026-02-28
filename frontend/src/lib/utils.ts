import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { keccak256 } from "js-sha3";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Deterministic PRNG using keccak256
export function nextSeed(
  currentSeed: string,
  blockNumber: number,
  timestamp: number
): string {
  const input = currentSeed + blockNumber.toString(16) + timestamp.toString(16);
  return "0x" + keccak256(input);
}

// Generate a fake tx hash
export function generateTxHash(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return (
    "0x" +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

// Generate a fake Ethereum address
export function generateAddress(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return (
    "0x" +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

// Deterministic shuffle using seed
export function deterministicShuffle<T>(arr: T[], seed: string): T[] {
  const result = [...arr];
  let hash = seed;
  for (let i = result.length - 1; i > 0; i--) {
    hash = "0x" + keccak256(hash + i.toString());
    const j = parseInt(hash.slice(2, 10), 16) % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Short address display
export function shortAddress(addr: string): string {
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

// Short hash display
export function shortHash(hash: string): string {
  return hash.slice(0, 10) + "...";
}

// Format MON amount
export function formatMON(amount: number): string {
  return amount.toFixed(2) + " MON";
}

// Generate a unique ID
export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

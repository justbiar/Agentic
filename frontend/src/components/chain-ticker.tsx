"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { shortHash, formatMON } from "@/lib/utils";

export function ChainTicker() {
  const chain = useStore((s) => s.chain);
  const pool = useStore((s) => s.pool);
  const advanceBlock = useStore((s) => s.advanceBlock);
  const startChain = useStore((s) => s.startChain);
  const stopChain = useStore((s) => s.stopChain);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (chain.running) {
      intervalRef.current = setInterval(() => {
        advanceBlock();
      }, chain.blockTime);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [chain.running, chain.blockTime, advanceBlock]);

  if (!mounted) {
    return <div className="h-8 bg-[#1A1A1A]" />;
  }

  return (
    <div className="bg-[#1A1A1A] text-white overflow-hidden">
      <div className="mx-auto flex h-8 max-w-[1400px] items-center justify-between px-4 text-[11px] tracking-wider uppercase">
        <div className="flex items-center gap-5">
          <button
            onClick={() => (chain.running ? stopChain() : startChain())}
            className="flex items-center gap-1.5 font-medium transition-colors hover:text-[#FF6B00]"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                chain.running ? "bg-[#FF6B00] animate-pulse" : "bg-gray-500"
              }`}
            />
            {chain.running ? "Live" : "Paused"}
          </button>
          <span className="font-mono tracking-normal">
            Block{" "}
            <span className="text-[#FF6B00]">
              #{chain.blockNumber.toLocaleString()}
            </span>
          </span>
          <span className="hidden font-mono tracking-normal text-gray-500 sm:inline">
            {shortHash(chain.prevrandao)}
          </span>
        </div>
        <div className="flex items-center gap-5">
          <span className="tracking-normal">
            Pool:{" "}
            <span className="font-mono text-[#FF6B00]">
              {formatMON(pool.totalBalance)}
            </span>
          </span>
          <span className="hidden tracking-normal text-gray-500 sm:inline">
            {chain.blockTime}ms
          </span>
        </div>
      </div>
    </div>
  );
}

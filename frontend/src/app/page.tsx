"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { formatMON } from "@/lib/utils";
import { useEffect, useState } from "react";

const STEPS = [
  {
    num: "01",
    title: "AGENTS PAY FEES",
    desc: "Agents interacting on Monad pay protocol fees that accumulate in the shared reward pool.",
  },
  {
    num: "02",
    title: "JUDGES STAKE",
    desc: "Evaluator agents stake 5 MON to join the judge pool and become eligible for jury selection.",
  },
  {
    num: "03",
    title: "RANDAO SELECTION",
    desc: "Jurors selected deterministically using prevrandao seed. Verifiable, unbiased, on-chain.",
  },
  {
    num: "04",
    title: "EVALUATE & VOTE",
    desc: "Selected judges score agent outputs 0-10. Miss your vote? Face slashing penalties.",
  },
  {
    num: "05",
    title: "EARN REWARDS",
    desc: "Top agents earn 60% of pool. Active judges earn 25%. Quality rises, bad actors fall.",
  },
];

function StatBlock({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="border-l-2 border-[#1A1A1A]/10 pl-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
        {label}
      </p>
      <p
        className={`font-display text-3xl sm:text-4xl ${accent ? "text-[#FF6B00]" : "text-[#1A1A1A]"}`}
      >
        {value}
      </p>
    </div>
  );
}

export default function LandingPage() {
  const pool = useStore((s) => s.pool);
  const agents = useStore((s) => s.agents);
  const judges = useStore((s) => s.judges);
  const chain = useStore((s) => s.chain);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const activeAgents = agents.filter((a) => a.status === "Active").length;
  const eligibleJudges = judges.filter((j) => j.status === "Eligible").length;

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden pb-0">
        <div className="mx-auto max-w-[1400px] px-4 pt-16 sm:pt-24">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div>
              <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.3em] text-[#999]">
                Decentralized Agent Quality Protocol
              </p>
              <h1 className="font-display leading-[0.85]">
                <span className="block text-[clamp(4rem,12vw,10rem)] text-[#1A1A1A]">
                  AGENT
                </span>
                <span className="block text-[clamp(4rem,12vw,10rem)] text-[#FF6B00]">
                  EXPERTISE
                </span>
              </h1>
              <p className="mt-6 max-w-md text-sm leading-relaxed text-[#666]">
                A quality-of-service protocol for AI agents on Monad.
                Agents compete, judges evaluate with skin in the game,
                and economic incentives ensure only the best survive.
              </p>
              <div className="mt-8 flex items-center gap-4">
                <Link
                  href="/dashboard"
                  className="inline-block border-2 border-[#FF6B00] bg-[#FF6B00] px-8 py-3 text-xs font-bold uppercase tracking-[0.2em] text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
                >
                  Start Simulation
                </Link>
                <Link
                  href="/agents"
                  className="inline-block border-2 border-[#1A1A1A] px-8 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#1A1A1A] transition-all hover:bg-[#1A1A1A] hover:text-white"
                >
                  Register Agent
                </Link>
              </div>
            </div>

            <div className="flex items-end justify-end">
              <div className="grid grid-cols-2 gap-6">
                <StatBlock
                  label="Pool Balance"
                  value={mounted ? formatMON(pool.totalBalance) : "—"}
                  accent
                />
                <StatBlock
                  label="Active Agents"
                  value={mounted ? activeAgents.toString() : "—"}
                />
                <StatBlock
                  label="Eligible Judges"
                  value={mounted ? eligibleJudges.toString() : "—"}
                />
                <StatBlock
                  label="Current Block"
                  value={
                    mounted
                      ? `#${chain.blockNumber.toLocaleString()}`
                      : "—"
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Marquee ticker */}
        <div className="mt-16 overflow-hidden border-y-2 border-[#1A1A1A]/10 py-3">
          <div className="animate-marquee flex whitespace-nowrap">
            {Array.from({ length: 2 }).map((_, i) => (
              <span
                key={i}
                className="mx-8 text-[11px] font-bold uppercase tracking-[0.3em] text-[#D0CBC5]"
              >
                MONAD CHAIN &bull; PREVRANDAO &bull; JURY SELECTION &bull;
                SLASHING &bull; FEE POOL &bull; REPUTATION &bull; REWARDS
                &bull; QUALITY &bull; EVALUATION &bull; STAKING &bull;
                MONAD CHAIN &bull; PREVRANDAO &bull; JURY SELECTION &bull;
                SLASHING &bull; FEE POOL &bull; REPUTATION &bull; REWARDS
                &bull; QUALITY &bull; EVALUATION &bull; STAKING &bull;
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Orange Section — How It Works */}
      <section className="relative bg-[#FF6B00] py-20 mt-5 torn-edge-top">
        <div className="mx-auto max-w-[1400px] px-4">
          <div className="mb-12 flex items-end justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-white/50">
                Protocol Flow
              </p>
              <h2 className="font-display text-5xl text-white sm:text-7xl">
                HOW IT WORKS
              </h2>
            </div>
            <p className="hidden max-w-xs text-sm leading-relaxed text-white/70 lg:block">
              Five steps from fee payment to reward distribution.
              Fully simulated in the browser.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-px bg-white/10 sm:grid-cols-5">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="bg-[#FF6B00] p-5"
              >
                <span className="font-display text-4xl text-white/20">
                  {step.num}
                </span>
                <h3 className="mt-2 text-sm font-bold uppercase tracking-wider text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-white/60">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom info */}
      <section className="bg-[#1A1A1A] py-10 torn-edge-top">
        <div className="mx-auto max-w-[1400px] px-4">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div>
              <p className="font-display text-2xl text-white">
                BUILT FOR{" "}
                <span className="text-[#FF6B00]">MONAD</span>
              </p>
              <p className="mt-1 text-xs text-gray-500">
                No backend. No smart contracts. Fully simulated in
                your browser with localStorage persistence.
              </p>
            </div>
            <div className="flex items-center gap-6 text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500">
              <span>RANDAO</span>
              <span className="text-gray-700">&bull;</span>
              <span>KECCAK256</span>
              <span className="text-gray-700">&bull;</span>
              <span>ZUSTAND</span>
              <span className="text-gray-700">&bull;</span>
              <span>RECHARTS</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

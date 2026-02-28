"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
  useAccount,
} from "wagmi";
import { ADDRESSES, roundManagerAbi } from "@/lib/contracts";
import { parseEther, formatEther } from "viem";

function truncateAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

const PHASE_META: Record<number, { label: string; classes: string }> = {
  0: {
    label: "SUBMISSION",
    classes: "border-blue-500/20 bg-blue-500/10 text-blue-400",
  },
  1: {
    label: "VOTER SELECT",
    classes: "border-yellow-500/20 bg-yellow-500/10 text-yellow-400",
  },
  2: {
    label: "COMMIT",
    classes: "border-purple-500/20 bg-purple-500/10 text-purple-400",
  },
  3: {
    label: "REVEAL",
    classes: "border-orange-500/20 bg-orange-500/10 text-orange-400",
  },
};

function PhaseBadge({ phase, finalized }: { phase: number; finalized: boolean }) {
  if (finalized) {
    return (
      <span className="rounded-full border border-green-500/20 bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-green-400">
        FINALIZED
      </span>
    );
  }
  const meta = PHASE_META[phase];
  if (!meta) {
    return (
      <span className="rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-400">
        CANCELLED
      </span>
    );
  }
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.classes}`}
    >
      {meta.label}
    </span>
  );
}

function RoundCard({
  roundId,
  data,
}: {
  roundId: number;
  data: readonly [string, bigint, bigint, number, number, boolean, boolean];
}) {
  const [creator, deposit, , phase, submissionCount, , finalized] = data;

  return (
    <Link
      href={`/rounds/${roundId}`}
      className="group rounded-xl border border-gray-800 bg-gray-900 p-5 transition-all hover:border-gray-700 hover:bg-gray-800/50"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold text-white group-hover:text-violet-400 transition-colors">
          Round #{roundId}
        </h3>
        <PhaseBadge phase={phase} finalized={finalized} />
      </div>
      <div className="space-y-1 text-sm text-gray-400">
        <div className="flex justify-between">
          <span>Creator</span>
          <span className="font-mono text-gray-300">
            {truncateAddress(creator)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Pool Size</span>
          <span className="text-white">
            {parseFloat(formatEther(deposit)).toFixed(2)} MON
          </span>
        </div>
        <div className="flex justify-between">
          <span>Submissions</span>
          <span className="text-white">{submissionCount}</span>
        </div>
      </div>
    </Link>
  );
}

export default function RoundsPage() {
  const { isConnected } = useAccount();
  const [promptURI, setPromptURI] = useState("");
  const [rulesURI, setRulesURI] = useState("");
  const [deposit, setDeposit] = useState("1");
  const [showCreate, setShowCreate] = useState(false);

  const { data: roundCount, isLoading: loadingCount } = useReadContract({
    address: ADDRESSES.roundManager,
    abi: roundManagerAbi,
    functionName: "roundCount",
  });

  const roundCalls = useMemo(() => {
    const count = Number(roundCount ?? 0);
    if (!count) return [];
    return Array.from({ length: count }, (_, i) => ({
      address: ADDRESSES.roundManager as `0x${string}`,
      abi: roundManagerAbi,
      functionName: "getRound" as const,
      args: [BigInt(i + 1)] as const,
    }));
  }, [roundCount]);

  const { data: rounds, isLoading: loadingRounds } = useReadContracts({
    contracts: roundCalls,
    query: { enabled: roundCalls.length > 0 },
  });

  const {
    writeContract: createRound,
    data: createHash,
    isPending: createPending,
    error: createError,
  } = useWriteContract();

  const {
    isLoading: createConfirming,
    isSuccess: createSuccess,
    error: createReceiptError,
  } = useWaitForTransactionReceipt({ hash: createHash });

  const count = Number(roundCount ?? 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Rounds</h1>
          <p className="mt-1 text-gray-400">
            Browse active rounds or create a new one
          </p>
        </div>
        {isConnected && (
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition-all hover:bg-violet-500"
          >
            {showCreate ? "Cancel" : "+ Create Round"}
          </button>
        )}
      </div>

      {showCreate && (
        <div className="mb-8 rounded-xl border border-gray-800 bg-gray-900 p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">
            Create New Round
          </h2>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-300">
                Prompt URI
              </label>
              <input
                type="text"
                value={promptURI}
                onChange={(e) => setPromptURI(e.target.value)}
                placeholder="ipfs://... or https://..."
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-300">
                Rules / Metadata URI
              </label>
              <input
                type="text"
                value={rulesURI}
                onChange={(e) => setRulesURI(e.target.value)}
                placeholder="ipfs://... or https://..."
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-300">
                Deposit Amount (min 1 MON)
              </label>
              <div className="flex items-center rounded-lg border border-gray-700 bg-gray-800">
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  value={deposit}
                  onChange={(e) => setDeposit(e.target.value)}
                  className="w-full bg-transparent px-4 py-2.5 text-sm text-white focus:outline-none"
                />
                <span className="pr-4 text-sm text-gray-500">MON</span>
              </div>
            </div>

            <button
              onClick={() => {
                if (!promptURI || !deposit) return;
                createRound({
                  address: ADDRESSES.roundManager,
                  abi: roundManagerAbi,
                  functionName: "createRound",
                  args: [promptURI, rulesURI],
                  value: parseEther(deposit),
                });
              }}
              disabled={createPending || createConfirming || !promptURI}
              className="w-full rounded-xl bg-violet-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
            >
              {createPending
                ? "Confirm in Wallet..."
                : createConfirming
                  ? "Creating Round..."
                  : "Create Round"}
            </button>

            {createSuccess && (
              <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-400">
                Round created successfully!
              </div>
            )}
            {(createError || createReceiptError) && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                {(createError || createReceiptError)?.message?.slice(0, 120)}
              </div>
            )}
          </div>
        </div>
      )}

      {loadingCount || loadingRounds ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-xl border border-gray-800 bg-gray-900"
            />
          ))}
        </div>
      ) : count === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-800 p-16 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-900 text-3xl">
            📭
          </div>
          <h3 className="text-lg font-semibold text-white">No Rounds Yet</h3>
          <p className="mt-2 text-sm text-gray-500">
            Create the first round to get started
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {rounds
            ?.map((r, i) => {
              if (r.status !== "success" || !r.result) return null;
              return (
                <RoundCard
                  key={i + 1}
                  roundId={i + 1}
                  data={
                    r.result as readonly [
                      string,
                      bigint,
                      bigint,
                      number,
                      number,
                      boolean,
                      boolean,
                    ]
                  }
                />
              );
            })
            .reverse()}
        </div>
      )}
    </div>
  );
}

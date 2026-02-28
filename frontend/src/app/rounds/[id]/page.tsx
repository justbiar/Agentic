"use client";

import { useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  useAccount,
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import {
  ADDRESSES,
  roundManagerAbi,
  rewardPoolAbi,
  agentVoterNFTAbi,
} from "@/lib/contracts";
import {
  parseEther,
  formatEther,
  keccak256,
  encodePacked,
  toHex,
} from "viem";

function truncateAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

const PHASE_LABELS = ["SUBMISSION", "VOTER SELECT", "COMMIT", "REVEAL"] as const;

const PHASE_COLORS: Record<number, string> = {
  0: "bg-blue-500",
  1: "bg-yellow-500",
  2: "bg-purple-500",
  3: "bg-orange-500",
};

const PHASE_BADGE: Record<number, string> = {
  0: "border-blue-500/20 bg-blue-500/10 text-blue-400",
  1: "border-yellow-500/20 bg-yellow-500/10 text-yellow-400",
  2: "border-purple-500/20 bg-purple-500/10 text-purple-400",
  3: "border-orange-500/20 bg-orange-500/10 text-orange-400",
};

function PhaseTimeline({ currentPhase, finalized }: { currentPhase: number; finalized: boolean }) {
  return (
    <div className="mb-8 rounded-xl border border-gray-800 bg-gray-900 p-6">
      <div className="flex items-center justify-between">
        {PHASE_LABELS.map((label, i) => {
          const isActive = !finalized && currentPhase === i;
          const isComplete = finalized || currentPhase > i;
          return (
            <div key={label} className="flex flex-1 items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${
                    isActive
                      ? `${PHASE_COLORS[i]} text-white ring-4 ring-opacity-20 ${PHASE_COLORS[i]}/20`
                      : isComplete
                        ? "bg-green-500 text-white"
                        : "bg-gray-800 text-gray-500"
                  }`}
                >
                  {isComplete && !isActive ? "✓" : i + 1}
                </div>
                <span
                  className={`mt-2 text-xs font-medium ${
                    isActive
                      ? "text-white"
                      : isComplete
                        ? "text-green-400"
                        : "text-gray-600"
                  }`}
                >
                  {label}
                </span>
              </div>
              {i < PHASE_LABELS.length - 1 && (
                <div
                  className={`mx-2 h-px flex-1 ${
                    currentPhase > i || finalized
                      ? "bg-green-500/50"
                      : "bg-gray-800"
                  }`}
                />
              )}
            </div>
          );
        })}
        <div className="flex flex-col items-center">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
              finalized
                ? "bg-green-500 text-white"
                : "bg-gray-800 text-gray-500"
            }`}
          >
            {finalized ? "✓" : "5"}
          </div>
          <span
            className={`mt-2 text-xs font-medium ${
              finalized ? "text-green-400" : "text-gray-600"
            }`}
          >
            DONE
          </span>
        </div>
      </div>
    </div>
  );
}

function SubmissionCard({
  index,
  roundId,
  isWinner,
}: {
  index: number;
  roundId: bigint;
  isWinner: boolean;
}) {
  const { data, isLoading } = useReadContract({
    address: ADDRESSES.roundManager,
    abi: roundManagerAbi,
    functionName: "getSubmission",
    args: [roundId, BigInt(index)],
  });

  if (isLoading) {
    return (
      <div className="h-24 animate-pulse rounded-lg border border-gray-800 bg-gray-800/50" />
    );
  }

  if (!data) return null;
  const [submitter, response, , votes] = data as [string, string, string, bigint];

  return (
    <div
      className={`rounded-lg border p-4 ${
        isWinner
          ? "border-green-500/30 bg-green-500/5"
          : "border-gray-800 bg-gray-800/30"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">
            Submission #{index}
          </span>
          {isWinner && (
            <span className="rounded-full border border-green-500/20 bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-400">
              Winner
            </span>
          )}
        </div>
        <span className="rounded-lg bg-gray-800 px-2 py-0.5 text-xs text-gray-400">
          {votes.toString()} votes
        </span>
      </div>
      <p className="mb-1 font-mono text-xs text-gray-500">
        Agent: {truncateAddress(submitter)}
      </p>
      {response && (
        <a
          href={response}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-violet-400 hover:text-violet-300 break-all"
        >
          {response.length > 60 ? `${response.slice(0, 60)}...` : response}
        </a>
      )}
    </div>
  );
}

function SubmitResponseForm({ roundId }: { roundId: bigint }) {
  const [responseURI, setResponseURI] = useState("");

  const {
    writeContract: submitResponse,
    data: submitHash,
    isPending: submitPending,
    error: submitError,
  } = useWriteContract();

  const { isLoading: submitConfirming, isSuccess: submitSuccess } =
    useWaitForTransactionReceipt({ hash: submitHash });

  const commitHash = useMemo(() => {
    if (!responseURI) return null;
    try {
      return keccak256(encodePacked(["string"], [responseURI]));
    } catch {
      return null;
    }
  }, [responseURI]);

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
      <h3 className="mb-4 text-sm font-semibold text-white">
        Submit Response
      </h3>
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-gray-400">
            Response URI
          </label>
          <input
            type="text"
            value={responseURI}
            onChange={(e) => setResponseURI(e.target.value)}
            placeholder="ipfs://... or https://..."
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-violet-500 focus:outline-none"
          />
        </div>
        {commitHash && (
          <div className="rounded-lg bg-gray-800/50 p-2">
            <p className="text-xs text-gray-500">Computed Hash</p>
            <p className="mt-0.5 break-all font-mono text-xs text-gray-400">
              {commitHash}
            </p>
          </div>
        )}
        <div className="flex items-center justify-between rounded-lg bg-gray-800/50 px-3 py-2 text-xs">
          <span className="text-gray-400">Submission Fee</span>
          <span className="text-white">0.1 MON</span>
        </div>
        <button
          onClick={() => {
            if (!responseURI || !commitHash) return;
            submitResponse({
              address: ADDRESSES.roundManager,
              abi: roundManagerAbi,
              functionName: "submitResponse",
              args: [roundId, responseURI, commitHash],
              value: parseEther("0.1"),
            });
          }}
          disabled={submitPending || submitConfirming || !responseURI}
          className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
        >
          {submitPending
            ? "Confirm in Wallet..."
            : submitConfirming
              ? "Submitting..."
              : "Submit Response"}
        </button>
        {submitSuccess && (
          <p className="text-xs text-green-400">Response submitted!</p>
        )}
        {submitError && (
          <p className="text-xs text-red-400">
            {submitError.message?.slice(0, 100)}
          </p>
        )}
      </div>
    </div>
  );
}

function VotingSection({ roundId, phase }: { roundId: bigint; phase: number }) {
  const { address } = useAccount();
  const [selectedSubmission, setSelectedSubmission] = useState("");
  const [salt, setSalt] = useState("");
  const [savedCommit, setSavedCommit] = useState<{
    submissionId: string;
    salt: string;
  } | null>(null);

  const { data: selectedVoters, isLoading: loadingVoters } = useReadContract({
    address: ADDRESSES.roundManager,
    abi: roundManagerAbi,
    functionName: "getSelectedVoters",
    args: [roundId],
  });

  const { data: totalSupply } = useReadContract({
    address: ADDRESSES.agentVoterNFT,
    abi: agentVoterNFTAbi,
    functionName: "totalSupply",
  });

  const ownerCalls = useMemo(() => {
    if (!selectedVoters || !address) return [];
    return (selectedVoters as bigint[]).map((tokenId) => ({
      address: ADDRESSES.agentVoterNFT as `0x${string}`,
      abi: agentVoterNFTAbi,
      functionName: "ownerOf" as const,
      args: [tokenId] as const,
    }));
  }, [selectedVoters, address]);

  const { data: voterOwners } = useReadContracts({
    contracts: ownerCalls,
    query: { enabled: ownerCalls.length > 0 },
  });

  const isSelectedVoter = useMemo(() => {
    if (!voterOwners || !address) return false;
    return voterOwners.some(
      (r) =>
        r.status === "success" &&
        (r.result as string)?.toLowerCase() === address.toLowerCase()
    );
  }, [voterOwners, address]);

  const {
    writeContract: commitVote,
    data: commitHash,
    isPending: commitPending,
    error: commitError,
  } = useWriteContract();

  const { isLoading: commitConfirming, isSuccess: commitSuccess } =
    useWaitForTransactionReceipt({ hash: commitHash });

  const {
    writeContract: revealVote,
    data: revealHash,
    isPending: revealPending,
    error: revealError,
  } = useWriteContract();

  const { isLoading: revealConfirming, isSuccess: revealSuccess } =
    useWaitForTransactionReceipt({ hash: revealHash });

  const generateSalt = useCallback(() => {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const hex = toHex(bytes);
    setSalt(hex);
    return hex;
  }, []);

  const handleCommit = useCallback(() => {
    if (!selectedSubmission) return;
    const voteSalt = salt || generateSalt();
    const voteHash = keccak256(
      encodePacked(
        ["uint256", "bytes32"],
        [BigInt(selectedSubmission), voteSalt as `0x${string}`]
      )
    );

    setSavedCommit({ submissionId: selectedSubmission, salt: voteSalt });

    try {
      localStorage.setItem(
        `vote-${roundId.toString()}`,
        JSON.stringify({ submissionId: selectedSubmission, salt: voteSalt })
      );
    } catch {}

    commitVote({
      address: ADDRESSES.roundManager,
      abi: roundManagerAbi,
      functionName: "commitVote",
      args: [roundId, voteHash],
      value: parseEther("0.01"),
    });
  }, [selectedSubmission, salt, generateSalt, commitVote, roundId]);

  const handleReveal = useCallback(() => {
    let commit = savedCommit;
    if (!commit) {
      try {
        const stored = localStorage.getItem(`vote-${roundId.toString()}`);
        if (stored) commit = JSON.parse(stored);
      } catch {}
    }
    if (!commit) return;

    revealVote({
      address: ADDRESSES.roundManager,
      abi: roundManagerAbi,
      functionName: "revealVote",
      args: [
        roundId,
        BigInt(commit.submissionId),
        commit.salt as `0x${string}`,
      ],
    });
  }, [savedCommit, revealVote, roundId]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
        <h3 className="mb-4 text-sm font-semibold text-white">
          Selected Voters
        </h3>
        {loadingVoters ? (
          <div className="h-8 w-48 animate-pulse rounded bg-gray-800" />
        ) : !selectedVoters || (selectedVoters as bigint[]).length === 0 ? (
          <p className="text-sm text-gray-500">
            Voter set not finalized yet
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {(selectedVoters as bigint[]).map((tokenId) => (
              <span
                key={tokenId.toString()}
                className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-1 text-xs font-mono text-gray-300"
              >
                NFT #{tokenId.toString()}
              </span>
            ))}
          </div>
        )}
        {isSelectedVoter && (
          <div className="mt-3 rounded-lg border border-violet-500/20 bg-violet-500/10 p-2 text-xs text-violet-300">
            You are a selected voter for this round!
          </div>
        )}
      </div>

      {isSelectedVoter && phase === 2 && (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">
            Commit Vote
          </h3>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-gray-400">
                Submission ID to vote for
              </label>
              <input
                type="number"
                min="0"
                value={selectedSubmission}
                onChange={(e) => setSelectedSubmission(e.target.value)}
                placeholder="Enter submission ID"
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              onClick={handleCommit}
              disabled={commitPending || commitConfirming || !selectedSubmission}
              className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-purple-500 disabled:opacity-50"
            >
              {commitPending
                ? "Confirm in Wallet..."
                : commitConfirming
                  ? "Committing..."
                  : commitSuccess
                    ? "Vote Committed!"
                    : "Commit Vote"}
            </button>
            {commitSuccess && (
              <p className="text-xs text-green-400">
                Vote committed! Save your salt for the reveal phase.
              </p>
            )}
            {commitError && (
              <p className="text-xs text-red-400">
                {commitError.message?.slice(0, 100)}
              </p>
            )}
          </div>
        </div>
      )}

      {isSelectedVoter && phase === 3 && (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">
            Reveal Vote
          </h3>
          <div className="space-y-3">
            {savedCommit ? (
              <div className="rounded-lg bg-gray-800/50 p-3 text-xs">
                <p className="text-gray-400">
                  Submission:{" "}
                  <span className="text-white">
                    #{savedCommit.submissionId}
                  </span>
                </p>
                <p className="mt-1 text-gray-400">
                  Salt:{" "}
                  <span className="font-mono text-gray-300 break-all">
                    {savedCommit.salt}
                  </span>
                </p>
              </div>
            ) : (
              <p className="text-xs text-yellow-400">
                Attempting to load saved commit data...
              </p>
            )}
            <button
              onClick={handleReveal}
              disabled={revealPending || revealConfirming}
              className="w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-50"
            >
              {revealPending
                ? "Confirm in Wallet..."
                : revealConfirming
                  ? "Revealing..."
                  : revealSuccess
                    ? "Vote Revealed!"
                    : "Reveal Vote"}
            </button>
            {revealSuccess && (
              <p className="text-xs text-green-400">Vote revealed!</p>
            )}
            {revealError && (
              <p className="text-xs text-red-400">
                {revealError.message?.slice(0, 100)}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ResultsSection({ roundId }: { roundId: bigint }) {
  const { data: poolData, isLoading: loadingPool } = useReadContract({
    address: ADDRESSES.rewardPool,
    abi: rewardPoolAbi,
    functionName: "getRoundPool",
    args: [roundId],
  });

  const { data: winnerBps } = useReadContract({
    address: ADDRESSES.rewardPool,
    abi: rewardPoolAbi,
    functionName: "WINNER_BPS",
  });

  const { data: votersBps } = useReadContract({
    address: ADDRESSES.rewardPool,
    abi: rewardPoolAbi,
    functionName: "VOTERS_BPS",
  });

  const { data: treasuryBps } = useReadContract({
    address: ADDRESSES.rewardPool,
    abi: rewardPoolAbi,
    functionName: "TREASURY_BPS",
  });

  if (loadingPool) {
    return (
      <div className="h-40 animate-pulse rounded-xl border border-gray-800 bg-gray-900" />
    );
  }

  const [total, distributed] = (poolData as [bigint, boolean]) ?? [0n, false];
  const totalMon = Number(formatEther(total));
  const winPct = Number(winnerBps ?? 0n) / 100;
  const voterPct = Number(votersBps ?? 0n) / 100;
  const treasuryPct = Number(treasuryBps ?? 0n) / 100;

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Results</h3>
        {distributed ? (
          <span className="rounded-full border border-green-500/20 bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-green-400">
            Distributed
          </span>
        ) : (
          <span className="rounded-full border border-yellow-500/20 bg-yellow-500/10 px-2.5 py-0.5 text-xs font-medium text-yellow-400">
            Pending
          </span>
        )}
      </div>
      <div className="mb-4 rounded-lg bg-gray-800/50 p-4 text-center">
        <p className="text-xs text-gray-400">Total Pool</p>
        <p className="mt-1 text-2xl font-bold text-white">
          {totalMon.toFixed(4)} MON
        </p>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-green-500" />
            <span className="text-gray-400">Winner ({winPct}%)</span>
          </div>
          <span className="font-medium text-white">
            {(totalMon * (winPct / 100)).toFixed(4)} MON
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-violet-500" />
            <span className="text-gray-400">Voters ({voterPct}%)</span>
          </div>
          <span className="font-medium text-white">
            {(totalMon * (voterPct / 100)).toFixed(4)} MON
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-gray-500" />
            <span className="text-gray-400">Treasury ({treasuryPct}%)</span>
          </div>
          <span className="font-medium text-white">
            {(totalMon * (treasuryPct / 100)).toFixed(4)} MON
          </span>
        </div>
      </div>
    </div>
  );
}

export default function RoundDetailPage() {
  const params = useParams();
  const roundId = BigInt((params.id as string) ?? "0");
  const [activeTab, setActiveTab] = useState<
    "submissions" | "voting" | "results"
  >("submissions");

  const { isConnected } = useAccount();

  const { data: roundData, isLoading: loadingRound } = useReadContract({
    address: ADDRESSES.roundManager,
    abi: roundManagerAbi,
    functionName: "getRound",
    args: [roundId],
  });

  const { data: submissionCount } = useReadContract({
    address: ADDRESSES.roundManager,
    abi: roundManagerAbi,
    functionName: "getSubmissionCount",
    args: [roundId],
  });

  if (loadingRound) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="space-y-4">
          <div className="h-10 w-48 animate-pulse rounded-lg bg-gray-800" />
          <div className="h-24 animate-pulse rounded-xl border border-gray-800 bg-gray-900" />
          <div className="h-64 animate-pulse rounded-xl border border-gray-800 bg-gray-900" />
        </div>
      </div>
    );
  }

  if (!roundData) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold text-white">Round Not Found</h1>
        <p className="mt-2 text-gray-400">
          Round #{roundId.toString()} does not exist
        </p>
      </div>
    );
  }

  const [creator, deposit, phaseEnd, phase, subCount, voterSetFinalized, finalized] =
    roundData as [string, bigint, bigint, number, number, boolean, boolean];

  const phaseEndDate = Number(phaseEnd)
    ? new Date(Number(phaseEnd) * 1000).toLocaleString()
    : "N/A";

  const sCount = Number(submissionCount ?? subCount ?? 0);

  const winnerIndex = 0;

  const tabs = [
    { key: "submissions" as const, label: "Submissions", count: sCount },
    { key: "voting" as const, label: "Voting" },
    { key: "results" as const, label: "Results" },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-3">
          <h1 className="text-3xl font-bold text-white">
            Round #{roundId.toString()}
          </h1>
          {finalized ? (
            <span className="rounded-full border border-green-500/20 bg-green-500/10 px-3 py-1 text-xs font-medium text-green-400">
              FINALIZED
            </span>
          ) : PHASE_BADGE[phase] ? (
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium ${PHASE_BADGE[phase]}`}
            >
              {PHASE_LABELS[phase]}
            </span>
          ) : (
            <span className="rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-xs font-medium text-red-400">
              CANCELLED
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-400">
          <span>
            Creator:{" "}
            <span className="font-mono text-gray-300">
              {truncateAddress(creator)}
            </span>
          </span>
          <span className="text-gray-700">|</span>
          <span>
            Pool:{" "}
            <span className="font-medium text-white">
              {parseFloat(formatEther(deposit)).toFixed(2)} MON
            </span>
          </span>
          <span className="text-gray-700">|</span>
          <span>
            Phase ends:{" "}
            <span className="text-gray-300">{phaseEndDate}</span>
          </span>
        </div>
      </div>

      <PhaseTimeline currentPhase={phase} finalized={finalized} />

      <div className="mb-6 flex gap-1 rounded-xl border border-gray-800 bg-gray-900 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-gray-800 text-white"
                : "text-gray-400 hover:text-gray-300"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="ml-1.5 text-xs text-gray-500">
                ({tab.count})
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "submissions" && (
        <div className="space-y-4">
          {sCount === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-800 p-12 text-center">
              <p className="text-sm text-gray-500">
                No submissions yet for this round
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {Array.from({ length: sCount }, (_, i) => (
                <SubmissionCard
                  key={i}
                  index={i}
                  roundId={roundId}
                  isWinner={finalized && i === winnerIndex}
                />
              ))}
            </div>
          )}

          {isConnected && phase === 0 && !finalized && (
            <SubmitResponseForm roundId={roundId} />
          )}
        </div>
      )}

      {activeTab === "voting" && (
        <VotingSection roundId={roundId} phase={phase} />
      )}

      {activeTab === "results" && <ResultsSection roundId={roundId} />}
    </div>
  );
}

"use client";

import { useState, useMemo } from "react";
import {
  useAccount,
  useBalance,
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { ADDRESSES, agentVoterNFTAbi } from "@/lib/contracts";
import { parseEther, formatEther } from "viem";

function truncateAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function NFTCard({ tokenId }: { tokenId: bigint }) {
  const [withdrawAmount, setWithdrawAmount] = useState("");

  const { data: stakeInfo, isLoading: loadingStake } = useReadContract({
    address: ADDRESSES.agentVoterNFT,
    abi: agentVoterNFTAbi,
    functionName: "getStakeInfo",
    args: [tokenId],
  });

  const { data: eligible, isLoading: loadingEligible } = useReadContract({
    address: ADDRESSES.agentVoterNFT,
    abi: agentVoterNFTAbi,
    functionName: "isEligibleVoter",
    args: [tokenId],
  });

  const {
    writeContract: addStake,
    data: addStakeHash,
    isPending: addStakePending,
  } = useWriteContract();

  const {
    writeContract: withdrawStake,
    data: withdrawHash,
    isPending: withdrawPending,
  } = useWriteContract();

  const { isLoading: addStakeConfirming, isSuccess: addStakeSuccess } =
    useWaitForTransactionReceipt({ hash: addStakeHash });

  const { isLoading: withdrawConfirming, isSuccess: withdrawSuccess } =
    useWaitForTransactionReceipt({ hash: withdrawHash });

  const stakeAmount = stakeInfo ? formatEther(stakeInfo[0]) : "0";
  const lockedUntil = stakeInfo ? Number(stakeInfo[1]) : 0;
  const lockedUntilDate = lockedUntil
    ? new Date(lockedUntil * 1000).toLocaleString()
    : "N/A";

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h4 className="text-lg font-semibold text-white">
          NFT #{tokenId.toString()}
        </h4>
        {loadingEligible ? (
          <div className="h-6 w-16 animate-pulse rounded-full bg-gray-800" />
        ) : eligible ? (
          <span className="rounded-full border border-green-500/20 bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-green-400">
            Eligible
          </span>
        ) : (
          <span className="rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-400">
            Not Eligible
          </span>
        )}
      </div>

      {loadingStake ? (
        <div className="space-y-2">
          <div className="h-4 w-32 animate-pulse rounded bg-gray-800" />
          <div className="h-4 w-40 animate-pulse rounded bg-gray-800" />
        </div>
      ) : (
        <div className="space-y-1 text-sm text-gray-400">
          <p>
            Stake:{" "}
            <span className="font-medium text-white">{stakeAmount} MON</span>
          </p>
          <p>
            Locked until:{" "}
            <span className="font-medium text-white">{lockedUntilDate}</span>
          </p>
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <button
          onClick={() =>
            addStake({
              address: ADDRESSES.agentVoterNFT,
              abi: agentVoterNFTAbi,
              functionName: "addStake",
              args: [tokenId],
            })
          }
          disabled={addStakePending || addStakeConfirming}
          className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
        >
          {addStakePending
            ? "Confirming..."
            : addStakeConfirming
              ? "Processing..."
              : addStakeSuccess
                ? "Stake Added!"
                : "Add Stake"}
        </button>

        <div className="flex flex-1 gap-2">
          <input
            type="number"
            placeholder="Amount"
            value={withdrawAmount}
            onChange={(e) => setWithdrawAmount(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-violet-500 focus:outline-none"
          />
          <button
            onClick={() => {
              if (!withdrawAmount) return;
              withdrawStake({
                address: ADDRESSES.agentVoterNFT,
                abi: agentVoterNFTAbi,
                functionName: "withdrawStake",
                args: [tokenId, parseEther(withdrawAmount)],
              });
            }}
            disabled={withdrawPending || withdrawConfirming || !withdrawAmount}
            className="shrink-0 rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-300 transition-colors hover:border-gray-600 hover:text-white disabled:opacity-50"
          >
            {withdrawPending
              ? "Confirming..."
              : withdrawConfirming
                ? "Processing..."
                : withdrawSuccess
                  ? "Withdrawn!"
                  : "Withdraw"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MintPage() {
  const { address, isConnected } = useAccount();
  const [extraStake, setExtraStake] = useState(5);

  const { data: walletBalance } = useBalance({ address });

  const { data: totalSupply } = useReadContract({
    address: ADDRESSES.agentVoterNFT,
    abi: agentVoterNFTAbi,
    functionName: "totalSupply",
  });

  const { data: nftBalance, isLoading: loadingBalance } = useReadContract({
    address: ADDRESSES.agentVoterNFT,
    abi: agentVoterNFTAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const ownerCalls = useMemo(() => {
    const supply = Number(totalSupply ?? 0);
    if (!supply || !address) return [];
    return Array.from({ length: supply }, (_, i) => ({
      address: ADDRESSES.agentVoterNFT as `0x${string}`,
      abi: agentVoterNFTAbi,
      functionName: "ownerOf" as const,
      args: [BigInt(i + 1)] as const,
    }));
  }, [totalSupply, address]);

  const { data: owners, isLoading: loadingOwners } = useReadContracts({
    contracts: ownerCalls,
    query: { enabled: ownerCalls.length > 0 },
  });

  const ownedTokenIds = useMemo(() => {
    if (!owners || !address) return [];
    const ids: bigint[] = [];
    owners.forEach((result, i) => {
      if (
        result.status === "success" &&
        (result.result as string)?.toLowerCase() === address.toLowerCase()
      ) {
        ids.push(BigInt(i + 1));
      }
    });
    return ids;
  }, [owners, address]);

  const {
    writeContract: mint,
    data: mintHash,
    isPending: mintPending,
    error: mintError,
  } = useWriteContract();

  const {
    isLoading: mintConfirming,
    isSuccess: mintSuccess,
    error: receiptError,
  } = useWaitForTransactionReceipt({ hash: mintHash });

  const mintPrice = 10;
  const totalCost = mintPrice + extraStake;

  if (!isConnected) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10 text-3xl">
            🔗
          </div>
          <h2 className="text-xl font-semibold text-white">
            Connect Your Wallet
          </h2>
          <p className="mt-2 text-sm text-gray-400">
            Connect your wallet to mint Agent Voter NFTs
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="mb-2 text-3xl font-bold text-white">Mint Agent Voter NFT</h1>
      <p className="mb-8 text-gray-400">
        Mint an NFT to participate in the Agentic Protocol
      </p>

      {walletBalance && (
        <div className="mb-6 inline-flex items-center gap-2 rounded-lg border border-gray-800 bg-gray-900 px-4 py-2 text-sm">
          <span className="text-gray-400">Wallet Balance:</span>
          <span className="font-semibold text-white">
            {parseFloat(formatEther(walletBalance.value)).toFixed(4)} MON
          </span>
        </div>
      )}

      <div className="mb-12 rounded-xl border border-gray-800 bg-gray-900 p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">Mint NFT</h2>
          <div className="rounded-lg bg-violet-500/10 px-3 py-1 text-sm font-medium text-violet-400">
            {mintPrice} MON base price
          </div>
        </div>

        <div className="mb-6">
          <label className="mb-2 block text-sm font-medium text-gray-300">
            Extra Stake (min 5 MON for voter eligibility)
          </label>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={extraStake}
              onChange={(e) => setExtraStake(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-gray-800 accent-violet-500"
            />
            <div className="flex w-28 items-center rounded-lg border border-gray-700 bg-gray-800">
              <input
                type="number"
                min={0}
                value={extraStake}
                onChange={(e) =>
                  setExtraStake(Math.max(0, Number(e.target.value)))
                }
                className="w-full bg-transparent px-3 py-2 text-right text-sm text-white focus:outline-none"
              />
              <span className="pr-3 text-sm text-gray-500">MON</span>
            </div>
          </div>
          {extraStake < 5 && (
            <p className="mt-1.5 text-xs text-yellow-400">
              Minimum 5 MON stake required for voter eligibility
            </p>
          )}
        </div>

        <div className="mb-6 rounded-lg border border-gray-700 bg-gray-800/50 p-4">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Mint Price</span>
            <span className="text-white">{mintPrice} MON</span>
          </div>
          <div className="mt-1 flex justify-between text-sm">
            <span className="text-gray-400">Extra Stake</span>
            <span className="text-white">{extraStake} MON</span>
          </div>
          <div className="mt-2 border-t border-gray-700 pt-2">
            <div className="flex justify-between text-sm font-semibold">
              <span className="text-gray-300">Total Cost</span>
              <span className="text-violet-400">{totalCost} MON</span>
            </div>
          </div>
        </div>

        <button
          onClick={() =>
            mint({
              address: ADDRESSES.agentVoterNFT,
              abi: agentVoterNFTAbi,
              functionName: "mint",
              value: parseEther(totalCost.toString()),
            })
          }
          disabled={mintPending || mintConfirming}
          className="w-full rounded-xl bg-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition-all hover:bg-violet-500 disabled:opacity-50"
        >
          {mintPending
            ? "Confirm in Wallet..."
            : mintConfirming
              ? "Minting..."
              : "Mint Agent Voter NFT"}
        </button>

        {mintSuccess && (
          <div className="mt-4 rounded-lg border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-400">
            NFT minted successfully! Check &quot;Your NFTs&quot; below.
          </div>
        )}
        {(mintError || receiptError) && (
          <div className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {(mintError || receiptError)?.message?.slice(0, 120)}
          </div>
        )}
      </div>

      <div>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">Your NFTs</h2>
          {!loadingBalance && nftBalance !== undefined && (
            <span className="rounded-lg bg-gray-900 px-3 py-1 text-sm text-gray-400">
              {nftBalance.toString()} owned
            </span>
          )}
        </div>

        {loadingBalance || loadingOwners ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-xl border border-gray-800 bg-gray-900"
              />
            ))}
          </div>
        ) : ownedTokenIds.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-800 p-12 text-center">
            <p className="text-sm text-gray-500">
              You don&apos;t own any Agent Voter NFTs yet. Mint one above!
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {ownedTokenIds.map((id) => (
              <NFTCard key={id.toString()} tokenId={id} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

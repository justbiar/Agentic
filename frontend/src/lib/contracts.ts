import { type Address } from "viem";

export const ADDRESSES = {
  agentVoterNFT: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as Address,
  rewardPool: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512" as Address,
  roundManager: "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0" as Address,
} as const;

export const agentVoterNFTAbi = [
  {
    type: "function",
    name: "mint",
    inputs: [],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "addStake",
    inputs: [{ name: "tokenId", type: "uint256", internalType: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "withdrawStake",
    inputs: [
      { name: "tokenId", type: "uint256", internalType: "uint256" },
      { name: "amount", type: "uint256", internalType: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "isEligibleVoter",
    inputs: [{ name: "tokenId", type: "uint256", internalType: "uint256" }],
    outputs: [{ name: "", type: "bool", internalType: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getEligibleVoters",
    inputs: [],
    outputs: [{ name: "", type: "uint256[]", internalType: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalSupply",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getStakeInfo",
    inputs: [{ name: "tokenId", type: "uint256", internalType: "uint256" }],
    outputs: [
      { name: "amount", type: "uint128", internalType: "uint128" },
      { name: "lockedUntil", type: "uint128", internalType: "uint128" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "ownerOf",
    inputs: [{ name: "tokenId", type: "uint256", internalType: "uint256" }],
    outputs: [{ name: "", type: "address", internalType: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "owner", type: "address", internalType: "address" }],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MINT_PRICE",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_STAKE",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_STAKE_DURATION",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "Minted",
    inputs: [
      { name: "to", type: "address", indexed: true, internalType: "address" },
      { name: "tokenId", type: "uint256", indexed: true, internalType: "uint256" },
    ],
  },
  {
    type: "event",
    name: "StakeAdded",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event",
    name: "StakeWithdrawn",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event",
    name: "StakeSlashed",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
] as const;

export const roundManagerAbi = [
  {
    type: "function",
    name: "createRound",
    inputs: [
      { name: "prompt", type: "string", internalType: "string" },
      { name: "metadata", type: "string", internalType: "string" },
    ],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "submitResponse",
    inputs: [
      { name: "roundId", type: "uint256", internalType: "uint256" },
      { name: "response", type: "string", internalType: "string" },
      { name: "commitHash", type: "bytes32", internalType: "bytes32" },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "commitVote",
    inputs: [
      { name: "roundId", type: "uint256", internalType: "uint256" },
      { name: "commitHash", type: "bytes32", internalType: "bytes32" },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "revealVote",
    inputs: [
      { name: "roundId", type: "uint256", internalType: "uint256" },
      { name: "submissionId", type: "uint256", internalType: "uint256" },
      { name: "salt", type: "bytes32", internalType: "bytes32" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "finalizeRound",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "cancelRound",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "finalizeVoterSet",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "commitSeed",
    inputs: [
      { name: "roundId", type: "uint256", internalType: "uint256" },
      { name: "seedHash", type: "bytes32", internalType: "bytes32" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "revealSeed",
    inputs: [
      { name: "roundId", type: "uint256", internalType: "uint256" },
      { name: "seed", type: "bytes32", internalType: "bytes32" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getRound",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [
      { name: "creator", type: "address", internalType: "address" },
      { name: "deposit", type: "uint128", internalType: "uint128" },
      { name: "phaseEnd", type: "uint64", internalType: "uint64" },
      { name: "phase", type: "uint8", internalType: "uint8" },
      { name: "submissionCount", type: "uint32", internalType: "uint32" },
      { name: "voterSetFinalized", type: "bool", internalType: "bool" },
      { name: "finalized", type: "bool", internalType: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSubmission",
    inputs: [
      { name: "roundId", type: "uint256", internalType: "uint256" },
      { name: "submissionId", type: "uint256", internalType: "uint256" },
    ],
    outputs: [
      { name: "submitter", type: "address", internalType: "address" },
      { name: "response", type: "string", internalType: "string" },
      { name: "commitHash", type: "bytes32", internalType: "bytes32" },
      { name: "votes", type: "uint256", internalType: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSubmissionCount",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSelectedVoters",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [{ name: "", type: "uint256[]", internalType: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getCurrentPhase",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [{ name: "", type: "uint8", internalType: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "roundCount",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_DEPOSIT",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "SUBMISSION_FEE",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTE_FEE",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTER_COUNT",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "SUBMISSION_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64", internalType: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTER_SELECTION_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64", internalType: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "COMMIT_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64", internalType: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "REVEAL_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64", internalType: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "RoundCreated",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "creator", type: "address", indexed: true, internalType: "address" },
      { name: "prompt", type: "string", indexed: false, internalType: "string" },
    ],
  },
  {
    type: "event",
    name: "ResponseSubmitted",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "submissionId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "submitter", type: "address", indexed: true, internalType: "address" },
    ],
  },
  {
    type: "event",
    name: "VoterSetFinalized",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "voters", type: "uint256[]", indexed: false, internalType: "uint256[]" },
    ],
  },
  {
    type: "event",
    name: "VoteCommitted",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "voter", type: "address", indexed: true, internalType: "address" },
    ],
  },
  {
    type: "event",
    name: "VoteRevealed",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "voter", type: "address", indexed: true, internalType: "address" },
      { name: "submissionId", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event",
    name: "RoundFinalized",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "winnerId", type: "uint256", indexed: false, internalType: "uint256" },
      { name: "winner", type: "address", indexed: false, internalType: "address" },
    ],
  },
  {
    type: "event",
    name: "RoundCancelled",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "reason", type: "string", indexed: false, internalType: "string" },
    ],
  },
] as const;

export const rewardPoolAbi = [
  {
    type: "function",
    name: "getRoundPool",
    inputs: [{ name: "roundId", type: "uint256", internalType: "uint256" }],
    outputs: [
      { name: "total", type: "uint128", internalType: "uint128" },
      { name: "distributed", type: "bool", internalType: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "WINNER_BPS",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTERS_BPS",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TREASURY_BPS",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "Deposited",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event",
    name: "RewardsDistributed",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "recipient", type: "address", indexed: false, internalType: "address" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event",
    name: "VoterRewarded",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "voter", type: "address", indexed: false, internalType: "address" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event",
    name: "TreasuryFunded",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
] as const;

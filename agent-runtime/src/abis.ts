export const RoundManagerABI = [
  {
    type: "constructor",
    inputs: [
      { name: "_nft", type: "address" },
      { name: "_rewardPool", type: "address" },
    ],
    stateMutability: "nonpayable",
  },
  // ── Write Functions ──
  {
    type: "function",
    name: "createRound",
    inputs: [
      { name: "promptURI", type: "string" },
      { name: "rulesURI", type: "string" },
    ],
    outputs: [{ name: "roundId", type: "uint256" }],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "submitResponse",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "responseURI", type: "string" },
      { name: "responseHash", type: "bytes32" },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "commitSeed",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "seedCommitment", type: "bytes32" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "revealSeed",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "seed", type: "bytes32" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "finalizeVoterSet",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "commitVote",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "commitment", type: "bytes32" },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "revealVote",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "submissionIndex", type: "uint256" },
      { name: "salt", type: "bytes32" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "finalizeRound",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "cancelRound",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // ── Read Functions ──
  {
    type: "function",
    name: "getCurrentPhase",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSubmission",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "index", type: "uint256" },
    ],
    outputs: [
      { name: "agent", type: "address" },
      { name: "responseURI", type: "string" },
      { name: "responseHash", type: "bytes32" },
      { name: "voteCount", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSubmissionCount",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSelectedVoters",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [{ name: "", type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getRevealedSeedCount",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getRound",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [
      { name: "creator", type: "address" },
      { name: "deposit", type: "uint128" },
      { name: "createdAtBlock", type: "uint64" },
      { name: "state", type: "uint8" },
      { name: "submissionCount", type: "uint32" },
      { name: "finalized", type: "bool" },
      { name: "voterSetFinalized", type: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "roundCount",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "hasSubmitted",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "agent", type: "address" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "voteCommitments",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "voter", type: "address" },
    ],
    outputs: [
      { name: "commitment", type: "bytes32" },
      { name: "committed", type: "bool" },
      { name: "revealed", type: "bool" },
      { name: "votedFor", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "seedCommitments",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "committer", type: "address" },
    ],
    outputs: [
      { name: "commitment", type: "bytes32" },
      { name: "committed", type: "bool" },
      { name: "revealed", type: "bool" },
      { name: "revealedSeed", type: "bytes32" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isSelectedVoter",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "tokenId", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "nft",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "rewardPool",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  // ── Constants ──
  {
    type: "function",
    name: "MIN_DEPOSIT",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "SUBMISSION_FEE",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTE_FEE",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_SUBMISSIONS",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTER_COUNT",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "SUBMISSION_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTER_SELECTION_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "COMMIT_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "REVEAL_PHASE",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FINALIZE_GRACE",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "SLASH_AMOUNT",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  // ── Events ──
  {
    type: "event",
    name: "RoundCreated",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "creator", type: "address", indexed: true },
      { name: "promptURI", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "ResponseSubmitted",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "submissionIndex", type: "uint256", indexed: true },
      { name: "agent", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "SeedCommitted",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "committer", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "SeedRevealed",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "revealer", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "VoterSetFinalized",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "voters", type: "uint256[]", indexed: false },
    ],
  },
  {
    type: "event",
    name: "VoteCommitted",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "voter", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "VoteRevealed",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "voter", type: "address", indexed: true },
      { name: "submissionIndex", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "RoundFinalized",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "winnerSubmissionIndex", type: "uint256", indexed: false },
      { name: "winnerAgent", type: "address", indexed: false },
    ],
  },
  {
    type: "event",
    name: "RoundCancelled",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "reason", type: "string", indexed: false },
    ],
  },
] as const;

export const AgentVoterNFTABI = [
  // ── Write Functions ──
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
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "withdrawStake",
    inputs: [
      { name: "tokenId", type: "uint256" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setRoundManager",
    inputs: [{ name: "_roundManager", type: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // ── Read Functions ──
  {
    type: "function",
    name: "isEligibleVoter",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getEligibleVoters",
    inputs: [],
    outputs: [{ name: "", type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalSupply",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getStakeInfo",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      { name: "amount", type: "uint128" },
      { name: "stakedAt", type: "uint128" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "ownerOf",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MINT_PRICE",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_STAKE",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_STAKE_DURATION",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "roundManager",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  // ── Events ──
  {
    type: "event",
    name: "Minted",
    inputs: [
      { name: "owner", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },
  {
    type: "event",
    name: "StakeAdded",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "StakeWithdrawn",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "StakeSlashed",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },
] as const;

export const RewardPoolABI = [
  // ── Write Functions ──
  {
    type: "function",
    name: "deposit",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "distributeRewards",
    inputs: [
      { name: "roundId", type: "uint256" },
      { name: "winner", type: "address" },
      { name: "majorityVoters", type: "address[]" },
      { name: "voterStakes", type: "uint256[]" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "withdrawTreasury",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setRoundManager",
    inputs: [{ name: "_roundManager", type: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setTreasury",
    inputs: [{ name: "_treasury", type: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // ── Read Functions ──
  {
    type: "function",
    name: "getRoundPool",
    inputs: [{ name: "roundId", type: "uint256" }],
    outputs: [
      { name: "totalAmount", type: "uint128" },
      { name: "distributed", type: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "accumulatedTreasury",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "roundManager",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "treasury",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "WINNER_BPS",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VOTERS_BPS",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TREASURY_BPS",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "BPS_DENOMINATOR",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  // ── Events ──
  {
    type: "event",
    name: "Deposited",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "RewardsDistributed",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "winner", type: "address", indexed: false },
      { name: "winnerAmount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "VoterRewarded",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "voter", type: "address", indexed: false },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "TreasuryFunded",
    inputs: [
      { name: "roundId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
] as const;

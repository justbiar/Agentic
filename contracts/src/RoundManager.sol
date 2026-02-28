// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "openzeppelin-contracts/contracts/utils/ReentrancyGuard.sol";
import "openzeppelin-contracts/contracts/access/Ownable.sol";

import {AgentVoterNFT} from "./AgentVoterNFT.sol";
import {RewardPool} from "./RewardPool.sol";
import {VoterSelection} from "./libraries/VoterSelection.sol";
import {CommitReveal} from "./libraries/CommitReveal.sol";

/// @title RoundManager
/// @notice Core orchestration for multi-agent voting rounds with commit-reveal.
contract RoundManager is Ownable, ReentrancyGuard {
    using CommitReveal for bytes32;

    // ──────────────────── Errors ────────────────────
    error InsufficientDeposit();
    error InvalidPhase();
    error RoundDoesNotExist();
    error SubmissionFeeRequired();
    error VoteFeeRequired();
    error AlreadySubmitted();
    error AlreadyCommittedSeed();
    error SeedNotCommitted();
    error SeedAlreadyRevealed();
    error SeedCommitmentMismatch();
    error NotEligibleVoter();
    error NotSelectedVoter();
    error AlreadyCommittedVote();
    error VoteNotCommitted();
    error VoteAlreadyRevealed();
    error VoteCommitmentMismatch();
    error InvalidSubmissionIndex();
    error MinSubmissionsNotMet();
    error NoVotersSelected();
    error NoVotesRevealed();
    error VoterSetAlreadyFinalized();
    error VoterSetNotFinalized();
    error RoundAlreadyFinalized();
    error NotEnoughEligibleVoters();
    error TransferFailed();
    error CannotCancel();

    // ──────────────────── Enums ─────────────────────
    enum RoundState {
        CREATED,
        SUBMISSION,
        VOTER_SELECTION,
        COMMIT,
        REVEAL,
        FINALIZED,
        CANCELLED
    }

    // ──────────────────── Structs ───────────────────
    struct Round {
        address creator;
        string promptURI;
        string rulesURI;
        uint128 deposit;
        uint64 createdAtBlock;
        uint64 submissionEndBlock;
        uint64 voterSelectionEndBlock;
        uint64 commitEndBlock;
        uint64 revealEndBlock;
        uint64 finalizeDeadlineBlock;
        RoundState state;
        bytes32 randomSeed;
        uint128 totalPool;
        uint32 submissionCount;
        uint32 winnerAgentIndex;
        bool finalized;
        bool voterSetFinalized;
    }

    struct Submission {
        address agent;
        string responseURI;
        bytes32 responseHash;
        uint256 voteCount;
    }

    struct VoteCommitment {
        bytes32 commitment;
        bool committed;
        bool revealed;
        uint256 votedFor;
    }

    struct SeedCommitment {
        bytes32 commitment;
        bool committed;
        bool revealed;
        bytes32 revealedSeed;
    }

    // ──────────────────── Constants ─────────────────
    uint256 public constant MIN_DEPOSIT = 1 ether;
    uint256 public constant SUBMISSION_FEE = 0.1 ether;
    uint256 public constant VOTE_FEE = 0.01 ether;
    uint256 public constant MIN_SUBMISSIONS = 2;
    uint256 public constant VOTER_COUNT = 7;

    uint64 public constant SUBMISSION_PHASE = 90;
    uint64 public constant VOTER_SELECTION_PHASE = 30;
    uint64 public constant COMMIT_PHASE = 90;
    uint64 public constant REVEAL_PHASE = 60;
    uint64 public constant FINALIZE_GRACE = 30;

    uint256 public constant SLASH_AMOUNT = 1 ether;

    // ──────────────────── State ─────────────────────
    AgentVoterNFT public nft;
    RewardPool public rewardPool;

    uint256 public roundCount;

    mapping(uint256 roundId => Round) internal _rounds;
    mapping(uint256 roundId => Submission[]) internal _submissions;
    mapping(uint256 roundId => mapping(address => bool)) public hasSubmitted;
    mapping(uint256 roundId => mapping(address => VoteCommitment)) public voteCommitments;
    mapping(uint256 roundId => mapping(address => SeedCommitment)) public seedCommitments;
    mapping(uint256 roundId => uint256[]) internal _selectedVoters;
    mapping(uint256 roundId => mapping(uint256 tokenId => bool)) public isSelectedVoter;
    mapping(uint256 roundId => bytes32[]) internal _revealedSeeds;

    // ──────────────────── Events ────────────────────
    event RoundCreated(uint256 indexed roundId, address indexed creator, string promptURI);
    event ResponseSubmitted(uint256 indexed roundId, uint256 indexed submissionIndex, address indexed agent);
    event SeedCommitted(uint256 indexed roundId, address indexed committer);
    event SeedRevealed(uint256 indexed roundId, address indexed revealer);
    event VoterSetFinalized(uint256 indexed roundId, uint256[] voters);
    event VoteCommitted(uint256 indexed roundId, address indexed voter);
    event VoteRevealed(uint256 indexed roundId, address indexed voter, uint256 submissionIndex);
    event RoundFinalized(uint256 indexed roundId, uint256 winnerSubmissionIndex, address winnerAgent);
    event RoundCancelled(uint256 indexed roundId, string reason);

    // ──────────────────── Constructor ───────────────
    constructor(address _nft, address _rewardPool) Ownable(msg.sender) {
        nft = AgentVoterNFT(_nft);
        rewardPool = RewardPool(_rewardPool);
    }

    // ──────────────────── Round Lifecycle ───────────

    /// @notice Create a new voting round with a prompt and rules.
    function createRound(
        string calldata promptURI,
        string calldata rulesURI
    ) external payable nonReentrant returns (uint256 roundId) {
        if (msg.value < MIN_DEPOSIT) revert InsufficientDeposit();

        roundId = ++roundCount;
        uint64 currentBlock = uint64(block.number);

        Round storage r = _rounds[roundId];
        r.creator = msg.sender;
        r.promptURI = promptURI;
        r.rulesURI = rulesURI;
        r.deposit = uint128(msg.value);
        r.createdAtBlock = currentBlock;
        r.submissionEndBlock = currentBlock + SUBMISSION_PHASE;
        r.voterSelectionEndBlock = currentBlock + SUBMISSION_PHASE + VOTER_SELECTION_PHASE;
        r.commitEndBlock = currentBlock + SUBMISSION_PHASE + VOTER_SELECTION_PHASE + COMMIT_PHASE;
        r.revealEndBlock = currentBlock + SUBMISSION_PHASE + VOTER_SELECTION_PHASE + COMMIT_PHASE + REVEAL_PHASE;
        r.finalizeDeadlineBlock = currentBlock + SUBMISSION_PHASE + VOTER_SELECTION_PHASE + COMMIT_PHASE + REVEAL_PHASE + FINALIZE_GRACE;
        r.state = RoundState.SUBMISSION;
        r.totalPool = uint128(msg.value);

        rewardPool.deposit{value: msg.value}(roundId);

        emit RoundCreated(roundId, msg.sender, promptURI);
    }

    /// @notice Submit a response to a round during the SUBMISSION phase.
    function submitResponse(
        uint256 roundId,
        string calldata responseURI,
        bytes32 responseHash
    ) external payable nonReentrant {
        Round storage r = _rounds[roundId];
        _requirePhase(r, RoundState.SUBMISSION);
        if (msg.value < SUBMISSION_FEE) revert SubmissionFeeRequired();
        if (hasSubmitted[roundId][msg.sender]) revert AlreadySubmitted();

        hasSubmitted[roundId][msg.sender] = true;

        uint256 idx = _submissions[roundId].length;
        _submissions[roundId].push(Submission({
            agent: msg.sender,
            responseURI: responseURI,
            responseHash: responseHash,
            voteCount: 0
        }));
        r.submissionCount++;
        r.totalPool += uint128(msg.value);

        rewardPool.deposit{value: msg.value}(roundId);

        emit ResponseSubmitted(roundId, idx, msg.sender);
    }

    /// @notice Commit a seed during the VOTER_SELECTION phase. Only eligible NFT holders.
    function commitSeed(uint256 roundId, bytes32 seedCommitment) external {
        Round storage r = _rounds[roundId];
        if (block.number <= r.submissionEndBlock || block.number > r.voterSelectionEndBlock) {
            revert InvalidPhase();
        }

        if (seedCommitments[roundId][msg.sender].committed) revert AlreadyCommittedSeed();

        // Caller must hold at least one eligible NFT
        _requireHoldsEligibleNFT(msg.sender);

        seedCommitments[roundId][msg.sender] = SeedCommitment({
            commitment: seedCommitment,
            committed: true,
            revealed: false,
            revealedSeed: bytes32(0)
        });

        emit SeedCommitted(roundId, msg.sender);
    }

    /// @notice Reveal a previously committed seed.
    function revealSeed(uint256 roundId, bytes32 seed) external {
        Round storage r = _rounds[roundId];
        if (block.number <= r.submissionEndBlock || block.number > r.voterSelectionEndBlock) {
            revert InvalidPhase();
        }

        SeedCommitment storage sc = seedCommitments[roundId][msg.sender];
        if (!sc.committed) revert SeedNotCommitted();
        if (sc.revealed) revert SeedAlreadyRevealed();

        if (!CommitReveal.verifySeedReveal(sc.commitment, seed)) {
            revert SeedCommitmentMismatch();
        }

        sc.revealed = true;
        sc.revealedSeed = seed;
        _revealedSeeds[roundId].push(seed);

        emit SeedRevealed(roundId, msg.sender);
    }

    /// @notice Finalize the voter set after the VOTER_SELECTION phase ends.
    function finalizeVoterSet(uint256 roundId) external {
        Round storage r = _rounds[roundId];
        if (block.number <= r.voterSelectionEndBlock) revert InvalidPhase();
        if (r.voterSetFinalized) revert VoterSetAlreadyFinalized();
        if (r.submissionCount < MIN_SUBMISSIONS) revert MinSubmissionsNotMet();

        bytes32 combinedSeed = CommitReveal.combineSeedsWithPrevrandao(
            _revealedSeeds[roundId],
            block.prevrandao
        );
        r.randomSeed = combinedSeed;

        uint256[] memory eligible = nft.getEligibleVoters();
        if (eligible.length == 0) revert NotEnoughEligibleVoters();

        uint256 count = VOTER_COUNT < eligible.length ? VOTER_COUNT : eligible.length;
        uint256[] memory selected = VoterSelection.selectVoters(eligible, combinedSeed, count);

        for (uint256 i; i < selected.length; i++) {
            _selectedVoters[roundId].push(selected[i]);
            isSelectedVoter[roundId][selected[i]] = true;
        }

        r.voterSetFinalized = true;
        r.state = RoundState.COMMIT;

        emit VoterSetFinalized(roundId, selected);
    }

    /// @notice Commit a vote during the COMMIT phase. Only selected voters.
    function commitVote(uint256 roundId, bytes32 commitment) external payable nonReentrant {
        Round storage r = _rounds[roundId];
        if (!r.voterSetFinalized) revert VoterSetNotFinalized();
        if (block.number <= r.voterSelectionEndBlock || block.number > r.commitEndBlock) {
            revert InvalidPhase();
        }
        if (msg.value < VOTE_FEE) revert VoteFeeRequired();

        _requireSelectedVoter(roundId, msg.sender);

        VoteCommitment storage vc = voteCommitments[roundId][msg.sender];
        if (vc.committed) revert AlreadyCommittedVote();

        vc.commitment = commitment;
        vc.committed = true;

        r.totalPool += uint128(msg.value);
        rewardPool.deposit{value: msg.value}(roundId);

        emit VoteCommitted(roundId, msg.sender);
    }

    /// @notice Reveal a previously committed vote during the REVEAL phase.
    function revealVote(
        uint256 roundId,
        uint256 submissionIndex,
        bytes32 salt
    ) external {
        Round storage r = _rounds[roundId];
        if (block.number <= r.commitEndBlock || block.number > r.revealEndBlock) {
            revert InvalidPhase();
        }
        if (submissionIndex >= r.submissionCount) revert InvalidSubmissionIndex();

        VoteCommitment storage vc = voteCommitments[roundId][msg.sender];
        if (!vc.committed) revert VoteNotCommitted();
        if (vc.revealed) revert VoteAlreadyRevealed();

        if (!CommitReveal.verifyVoteReveal(vc.commitment, roundId, submissionIndex, salt)) {
            revert VoteCommitmentMismatch();
        }

        vc.revealed = true;
        vc.votedFor = submissionIndex;

        _submissions[roundId][submissionIndex].voteCount++;

        emit VoteRevealed(roundId, msg.sender, submissionIndex);
    }

    /// @notice Finalize the round: tally votes, pay rewards, slash non-revealers.
    function finalizeRound(uint256 roundId) external nonReentrant {
        Round storage r = _rounds[roundId];
        if (r.finalized) revert RoundAlreadyFinalized();
        if (block.number <= r.revealEndBlock) revert InvalidPhase();
        if (!r.voterSetFinalized) revert VoterSetNotFinalized();

        r.finalized = true;
        r.state = RoundState.FINALIZED;

        // Find submission with most votes
        uint256 maxVotes;
        uint256 winnerIdx;
        uint256 subCount = r.submissionCount;

        for (uint256 i; i < subCount; i++) {
            uint256 vc = _submissions[roundId][i].voteCount;
            if (vc > maxVotes) {
                maxVotes = vc;
                winnerIdx = i;
            }
        }
        r.winnerAgentIndex = uint32(winnerIdx);

        address winnerAgent = _submissions[roundId][winnerIdx].agent;

        // Build majority voter lists and slash non-revealers
        uint256[] memory selected = _selectedVoters[roundId];
        uint256 selectedLen = selected.length;

        address[] memory majorityVoters = new address[](selectedLen);
        uint256[] memory voterStakes = new uint256[](selectedLen);
        uint256 majorityCount;

        for (uint256 i; i < selectedLen; i++) {
            uint256 tokenId = selected[i];
            address voterAddr = nft.ownerOf(tokenId);
            VoteCommitment memory vc = voteCommitments[roundId][voterAddr];

            if (vc.committed && vc.revealed && vc.votedFor == winnerIdx) {
                majorityVoters[majorityCount] = voterAddr;
                (uint128 stakeAmt,) = nft.getStakeInfo(tokenId);
                voterStakes[majorityCount] = stakeAmt;
                majorityCount++;
            }

            // Slash voters who committed but didn't reveal
            if (vc.committed && !vc.revealed) {
                nft.slashStake(tokenId, SLASH_AMOUNT);
            }
        }

        // Trim arrays
        assembly {
            mstore(majorityVoters, majorityCount)
            mstore(voterStakes, majorityCount)
        }

        rewardPool.distributeRewards(roundId, winnerAgent, majorityVoters, voterStakes);

        emit RoundFinalized(roundId, winnerIdx, winnerAgent);
    }

    /// @notice Cancel a round if minimum submissions not met after submission phase.
    function cancelRound(uint256 roundId) external {
        Round storage r = _rounds[roundId];
        if (r.finalized || r.state == RoundState.CANCELLED) revert CannotCancel();

        string memory reason;

        if (block.number > r.submissionEndBlock && r.submissionCount < MIN_SUBMISSIONS) {
            reason = "Insufficient submissions";
        } else if (block.number > r.finalizeDeadlineBlock && !r.finalized) {
            reason = "Finalize deadline passed";
        } else {
            revert CannotCancel();
        }

        r.state = RoundState.CANCELLED;
        r.finalized = true;

        emit RoundCancelled(roundId, reason);
    }

    // ──────────────────── View Functions ────────────

    /// @notice Get the current phase of a round based on block number.
    function getCurrentPhase(uint256 roundId) external view returns (RoundState) {
        Round storage r = _rounds[roundId];
        if (r.state == RoundState.FINALIZED || r.state == RoundState.CANCELLED) {
            return r.state;
        }
        if (block.number <= r.submissionEndBlock) return RoundState.SUBMISSION;
        if (block.number <= r.voterSelectionEndBlock) return RoundState.VOTER_SELECTION;
        if (block.number <= r.commitEndBlock) return RoundState.COMMIT;
        if (block.number <= r.revealEndBlock) return RoundState.REVEAL;
        return RoundState.FINALIZED;
    }

    /// @notice Get submission details for a round.
    function getSubmission(uint256 roundId, uint256 index) external view returns (
        address agent,
        string memory responseURI,
        bytes32 responseHash,
        uint256 voteCount
    ) {
        Submission memory s = _submissions[roundId][index];
        return (s.agent, s.responseURI, s.responseHash, s.voteCount);
    }

    /// @notice Get the number of submissions in a round.
    function getSubmissionCount(uint256 roundId) external view returns (uint256) {
        return _submissions[roundId].length;
    }

    /// @notice Get the selected voters for a round.
    function getSelectedVoters(uint256 roundId) external view returns (uint256[] memory) {
        return _selectedVoters[roundId];
    }

    /// @notice Get the number of revealed seeds for a round.
    function getRevealedSeedCount(uint256 roundId) external view returns (uint256) {
        return _revealedSeeds[roundId].length;
    }

    /// @notice Get round info.
    function getRound(uint256 roundId) external view returns (
        address creator,
        uint128 deposit,
        uint64 createdAtBlock,
        RoundState state,
        uint32 submissionCount,
        bool finalized,
        bool voterSetFinalized
    ) {
        Round storage r = _rounds[roundId];
        return (r.creator, r.deposit, r.createdAtBlock, r.state, r.submissionCount, r.finalized, r.voterSetFinalized);
    }

    // ──────────────────── Internal ──────────────────

    function _requirePhase(Round storage r, RoundState expected) internal view {
        if (expected == RoundState.SUBMISSION) {
            if (block.number > r.submissionEndBlock || r.state == RoundState.CANCELLED) {
                revert InvalidPhase();
            }
        }
    }

    function _requireHoldsEligibleNFT(address account) internal view {
        uint256[] memory eligible = nft.getEligibleVoters();
        for (uint256 i; i < eligible.length; i++) {
            if (nft.ownerOf(eligible[i]) == account) return;
        }
        revert NotEligibleVoter();
    }

    function _requireSelectedVoter(uint256 roundId, address voter) internal view {
        uint256[] memory selected = _selectedVoters[roundId];
        for (uint256 i; i < selected.length; i++) {
            if (nft.ownerOf(selected[i]) == voter) return;
        }
        revert NotSelectedVoter();
    }
}

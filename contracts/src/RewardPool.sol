// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "openzeppelin-contracts/contracts/access/Ownable.sol";
import "openzeppelin-contracts/contracts/utils/ReentrancyGuard.sol";

/// @title RewardPool
/// @notice Collects fees and distributes rewards: 70% winner, 20% majority voters, 10% treasury.
contract RewardPool is Ownable, ReentrancyGuard {
    // ──────────────────── Errors ────────────────────
    error OnlyRoundManager();
    error ZeroAddress();
    error ZeroAmount();
    error AlreadyDistributed();
    error InsufficientTreasuryBalance();
    error TransferFailed();
    error InvalidArrayLengths();
    error RoundManagerAlreadySet();

    // ──────────────────── Types ─────────────────────
    struct RoundPool {
        uint128 totalAmount;
        bool distributed;
    }

    // ──────────────────── State ─────────────────────
    address public roundManager;
    address public treasury;
    uint256 public accumulatedTreasury;

    mapping(uint256 roundId => RoundPool) public roundPools;

    // ──────────────────── Constants ─────────────────
    uint256 public constant WINNER_BPS = 7000;   // 70%
    uint256 public constant VOTERS_BPS = 2000;   // 20%
    uint256 public constant TREASURY_BPS = 1000; // 10%
    uint256 public constant BPS_DENOMINATOR = 10000;

    // ──────────────────── Events ────────────────────
    event Deposited(uint256 indexed roundId, uint256 amount);
    event RewardsDistributed(uint256 indexed roundId, address winner, uint256 winnerAmount);
    event VoterRewarded(uint256 indexed roundId, address voter, uint256 amount);
    event TreasuryFunded(uint256 indexed roundId, uint256 amount);
    event TreasuryWithdrawn(address indexed to, uint256 amount);
    event TreasurySet(address indexed treasury);
    event RoundManagerSet(address indexed roundManager);

    // ──────────────────── Modifiers ─────────────────
    modifier onlyRoundManager() {
        if (msg.sender != roundManager) revert OnlyRoundManager();
        _;
    }

    // ──────────────────── Constructor ───────────────
    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
    }

    // ──────────────────── Admin ─────────────────────

    /// @notice Set the RoundManager address (one-time by owner).
    function setRoundManager(address _roundManager) external onlyOwner {
        if (_roundManager == address(0)) revert ZeroAddress();
        if (roundManager != address(0)) revert RoundManagerAlreadySet();
        roundManager = _roundManager;
        emit RoundManagerSet(_roundManager);
    }

    /// @notice Update the treasury address.
    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasurySet(_treasury);
    }

    // ──────────────────── Core ──────────────────────

    /// @notice Deposit funds for a specific round. Called by RoundManager.
    function deposit(uint256 roundId) external payable onlyRoundManager {
        if (msg.value == 0) revert ZeroAmount();
        roundPools[roundId].totalAmount += uint128(msg.value);
        emit Deposited(roundId, msg.value);
    }

    /// @notice Distribute rewards for a finalized round.
    /// @param roundId The round to distribute for.
    /// @param winner The winning agent address.
    /// @param majorityVoters Addresses of voters who voted for the winner.
    /// @param voterStakes Corresponding stake amounts for pro-rata calculation.
    function distributeRewards(
        uint256 roundId,
        address winner,
        address[] calldata majorityVoters,
        uint256[] calldata voterStakes
    ) external onlyRoundManager nonReentrant {
        if (majorityVoters.length != voterStakes.length) revert InvalidArrayLengths();

        RoundPool storage pool = roundPools[roundId];
        if (pool.distributed) revert AlreadyDistributed();
        pool.distributed = true;

        uint256 total = pool.totalAmount;

        uint256 winnerAmount = (total * WINNER_BPS) / BPS_DENOMINATOR;
        uint256 votersTotal = (total * VOTERS_BPS) / BPS_DENOMINATOR;
        uint256 treasuryAmount = total - winnerAmount - votersTotal;

        // Pay the winner
        _safeTransfer(winner, winnerAmount);
        emit RewardsDistributed(roundId, winner, winnerAmount);

        // Pay majority voters pro-rata by stake
        if (majorityVoters.length > 0) {
            uint256 totalStake;
            for (uint256 i; i < voterStakes.length; i++) {
                totalStake += voterStakes[i];
            }

            if (totalStake > 0) {
                uint256 distributed;
                for (uint256 i; i < majorityVoters.length; i++) {
                    uint256 voterShare;
                    if (i == majorityVoters.length - 1) {
                        voterShare = votersTotal - distributed;
                    } else {
                        voterShare = (votersTotal * voterStakes[i]) / totalStake;
                    }
                    distributed += voterShare;
                    _safeTransfer(majorityVoters[i], voterShare);
                    emit VoterRewarded(roundId, majorityVoters[i], voterShare);
                }
            } else {
                treasuryAmount += votersTotal;
            }
        } else {
            treasuryAmount += votersTotal;
        }

        // Fund treasury
        accumulatedTreasury += treasuryAmount;
        emit TreasuryFunded(roundId, treasuryAmount);
    }

    /// @notice Withdraw accumulated treasury funds.
    function withdrawTreasury(uint256 amount) external onlyOwner nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (amount > accumulatedTreasury) revert InsufficientTreasuryBalance();
        accumulatedTreasury -= amount;

        _safeTransfer(treasury, amount);
        emit TreasuryWithdrawn(treasury, amount);
    }

    // ──────────────────── View ──────────────────────

    /// @notice Get the pool info for a round.
    function getRoundPool(uint256 roundId) external view returns (uint128 totalAmount, bool distributed) {
        RoundPool memory pool = roundPools[roundId];
        return (pool.totalAmount, pool.distributed);
    }

    // ──────────────────── Internal ──────────────────

    function _safeTransfer(address to, uint256 amount) internal {
        if (amount == 0) return;
        (bool success,) = to.call{value: amount}("");
        if (!success) revert TransferFailed();
    }
}

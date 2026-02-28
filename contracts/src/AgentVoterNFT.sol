// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "openzeppelin-contracts/contracts/token/ERC721/ERC721.sol";
import "openzeppelin-contracts/contracts/access/Ownable.sol";
import "openzeppelin-contracts/contracts/utils/ReentrancyGuard.sol";

/// @title AgentVoterNFT
/// @notice ERC721 NFT granting voter eligibility with a staking mechanism.
/// @dev Minting costs 10 MON; each NFT tracks a separate MON stake for governance weight.
contract AgentVoterNFT is ERC721, Ownable, ReentrancyGuard {
    // ──────────────────── Errors ────────────────────
    error InsufficientMintPayment();
    error InvalidTokenId();
    error NotTokenOwner();
    error InsufficientStake();
    error BelowMinStake();
    error OnlyRoundManager();
    error RoundManagerAlreadySet();
    error ZeroAddress();
    error TransferFailed();
    error ZeroAmount();

    // ──────────────────── Types ─────────────────────
    struct StakeInfo {
        uint128 amount;
        uint128 stakedAt; // block number when last staked / transferred
    }

    // ──────────────────── Constants ─────────────────
    uint256 public constant MINT_PRICE = 10 ether;
    uint256 public constant MIN_STAKE = 5 ether;
    uint256 public constant MIN_STAKE_DURATION = 1500; // blocks

    // ──────────────────── State ─────────────────────
    uint256 private _nextTokenId = 1;
    address public roundManager;
    uint256[] private _allTokenIds;

    mapping(uint256 tokenId => StakeInfo) public stakes;

    // ──────────────────── Events ────────────────────
    event Minted(address indexed owner, uint256 indexed tokenId);
    event StakeAdded(uint256 indexed tokenId, uint256 amount);
    event StakeWithdrawn(uint256 indexed tokenId, uint256 amount);
    event StakeSlashed(uint256 indexed tokenId, uint256 amount);
    event RoundManagerSet(address indexed roundManager);

    // ──────────────────── Modifiers ─────────────────
    modifier onlyRoundManager() {
        if (msg.sender != roundManager) revert OnlyRoundManager();
        _;
    }

    modifier validToken(uint256 tokenId) {
        if (tokenId == 0 || tokenId >= _nextTokenId) revert InvalidTokenId();
        _;
    }

    // ──────────────────── Constructor ───────────────
    constructor() ERC721("AgentVoterNFT", "AVNFT") Ownable(msg.sender) {}

    // ──────────────────── Admin ─────────────────────

    /// @notice Set the RoundManager address (one-time setup by owner).
    function setRoundManager(address _roundManager) external onlyOwner {
        if (_roundManager == address(0)) revert ZeroAddress();
        if (roundManager != address(0)) revert RoundManagerAlreadySet();
        roundManager = _roundManager;
        emit RoundManagerSet(_roundManager);
    }

    // ──────────────────── Minting ───────────────────

    /// @notice Mint a new AgentVoterNFT. Costs exactly MINT_PRICE; any excess is added as stake.
    function mint() external payable nonReentrant {
        if (msg.value < MINT_PRICE) revert InsufficientMintPayment();

        uint256 tokenId = _nextTokenId++;
        _safeMint(msg.sender, tokenId);
        _allTokenIds.push(tokenId);

        uint256 stakeAmount = msg.value - MINT_PRICE;
        if (stakeAmount > 0) {
            stakes[tokenId] = StakeInfo({
                amount: uint128(stakeAmount),
                stakedAt: uint128(block.number)
            });
            emit StakeAdded(tokenId, stakeAmount);
        }

        emit Minted(msg.sender, tokenId);
    }

    // ──────────────────── Staking ───────────────────

    /// @notice Add additional stake to an NFT you own.
    function addStake(uint256 tokenId) external payable nonReentrant validToken(tokenId) {
        if (ownerOf(tokenId) != msg.sender) revert NotTokenOwner();
        if (msg.value == 0) revert ZeroAmount();

        StakeInfo storage info = stakes[tokenId];
        if (info.amount == 0) {
            info.stakedAt = uint128(block.number);
        }
        info.amount += uint128(msg.value);

        emit StakeAdded(tokenId, msg.value);
    }

    /// @notice Withdraw stake from an NFT you own. Must maintain MIN_STAKE if used as an active voter.
    function withdrawStake(uint256 tokenId, uint256 amount) external nonReentrant validToken(tokenId) {
        if (ownerOf(tokenId) != msg.sender) revert NotTokenOwner();
        if (amount == 0) revert ZeroAmount();

        StakeInfo storage info = stakes[tokenId];
        if (info.amount < amount) revert InsufficientStake();

        uint256 remaining = info.amount - amount;
        if (remaining > 0 && remaining < MIN_STAKE) revert BelowMinStake();

        info.amount = uint128(remaining);

        (bool success,) = msg.sender.call{value: amount}("");
        if (!success) revert TransferFailed();

        emit StakeWithdrawn(tokenId, amount);
    }

    /// @notice Slash stake from an NFT. Only callable by the RoundManager for protocol violations.
    function slashStake(uint256 tokenId, uint256 amount) external onlyRoundManager validToken(tokenId) {
        StakeInfo storage info = stakes[tokenId];
        uint256 slashable = amount > info.amount ? info.amount : amount;
        info.amount -= uint128(slashable);

        // Slashed funds stay in the contract (sent to RewardPool by RoundManager separately)
        emit StakeSlashed(tokenId, slashable);
    }

    // ──────────────────── View ──────────────────────

    /// @notice Check if a token ID is eligible to vote (meets stake and duration requirements).
    function isEligibleVoter(uint256 tokenId) public view validToken(tokenId) returns (bool) {
        StakeInfo memory info = stakes[tokenId];
        if (info.amount < MIN_STAKE) return false;
        if (block.number < info.stakedAt + MIN_STAKE_DURATION) return false;
        return true;
    }

    /// @notice Returns all token IDs that currently meet voter eligibility.
    function getEligibleVoters() external view returns (uint256[] memory) {
        uint256 count;
        uint256 len = _allTokenIds.length;

        for (uint256 i; i < len; i++) {
            if (isEligibleVoter(_allTokenIds[i])) {
                count++;
            }
        }

        uint256[] memory eligible = new uint256[](count);
        uint256 idx;
        for (uint256 i; i < len; i++) {
            if (isEligibleVoter(_allTokenIds[i])) {
                eligible[idx++] = _allTokenIds[i];
            }
        }
        return eligible;
    }

    /// @notice Total number of NFTs minted.
    function totalSupply() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    /// @notice Get the stake info for a token.
    function getStakeInfo(uint256 tokenId) external view validToken(tokenId) returns (uint128 amount, uint128 stakedAt) {
        StakeInfo memory info = stakes[tokenId];
        return (info.amount, info.stakedAt);
    }

    // ──────────────────── Internal / Hooks ──────────

    /// @dev Reset stakedAt on transfer to prevent rent-seeking via secondary sales.
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override returns (address) {
        address from = super._update(to, tokenId, auth);

        // On transfer (not mint/burn), reset the stake timer
        if (from != address(0) && to != address(0)) {
            stakes[tokenId].stakedAt = uint128(block.number);
        }

        return from;
    }
}

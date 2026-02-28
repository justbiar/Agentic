// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title VoterSelection
/// @notice Deterministic voter selection via Fisher-Yates partial shuffle.
library VoterSelection {
    error InsufficientEligibleVoters();

    /// @notice Select `count` voters from eligible token IDs using a deterministic seed.
    /// @dev Uses Fisher-Yates partial shuffle for unbiased selection in O(count) swaps.
    /// @param eligibleTokenIds Array of token IDs eligible for voting.
    /// @param seed Randomness seed derived from commit-reveal + prevrandao.
    /// @param count Number of voters to select.
    /// @return selectedTokenIds The selected voter token IDs.
    function selectVoters(
        uint256[] memory eligibleTokenIds,
        bytes32 seed,
        uint256 count
    ) internal pure returns (uint256[] memory selectedTokenIds) {
        uint256 n = eligibleTokenIds.length;

        if (count >= n) {
            return eligibleTokenIds;
        }

        // Fisher-Yates partial shuffle: select first `count` elements
        for (uint256 i = 0; i < count; i++) {
            uint256 remaining = n - i;
            uint256 j = i + (uint256(keccak256(abi.encodePacked(seed, i))) % remaining);

            // Swap elements i and j
            (eligibleTokenIds[i], eligibleTokenIds[j]) = (eligibleTokenIds[j], eligibleTokenIds[i]);
        }

        // Copy first `count` elements into result
        selectedTokenIds = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            selectedTokenIds[i] = eligibleTokenIds[i];
        }
    }
}

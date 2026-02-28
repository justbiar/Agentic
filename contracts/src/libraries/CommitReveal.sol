// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

library CommitReveal {
    error AlreadyCommitted();
    error NotCommitted();
    error AlreadyRevealed();
    error CommitmentMismatch();

    function computeVoteCommitment(
        uint256 roundId,
        uint256 submissionIndex,
        bytes32 salt
    ) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(roundId, submissionIndex, salt));
    }

    function computeSeedCommitment(bytes32 seed) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(seed));
    }

    function verifyVoteReveal(
        bytes32 commitment,
        uint256 roundId,
        uint256 submissionIndex,
        bytes32 salt
    ) internal pure returns (bool) {
        return commitment == computeVoteCommitment(roundId, submissionIndex, salt);
    }

    function verifySeedReveal(bytes32 commitment, bytes32 seed) internal pure returns (bool) {
        return commitment == computeSeedCommitment(seed);
    }

    function combineSeedsWithPrevrandao(
        bytes32[] memory seeds,
        uint256 prevrandao
    ) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(seeds, prevrandao));
    }
}

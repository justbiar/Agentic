// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "forge-std/Test.sol";
import "../src/AgentVoterNFT.sol";
import "../src/RoundManager.sol";
import "../src/RewardPool.sol";
import "../src/libraries/CommitReveal.sol";

contract IntegrationTest is Test {
    AgentVoterNFT internal nft;
    RewardPool internal rewardPool;
    RoundManager internal rm;
    address internal treasury = makeAddr("treasury");
    address internal roundCreator = makeAddr("roundCreator");
    uint256 internal constant NUM_HOLDERS = 25;
    uint256 internal constant NUM_AGENTS = 5;
    address[] internal holders;
    address[] internal agents;

    function setUp() public {
        nft = new AgentVoterNFT();
        rewardPool = new RewardPool(treasury);
        rm = new RoundManager(address(nft), address(rewardPool));
        nft.setRoundManager(address(rm));
        rewardPool.setRoundManager(address(rm));
        for (uint256 i; i < NUM_AGENTS; i++) {
            address a = address(uint160(0x3000 + i));
            agents.push(a);
            vm.deal(a, 50 ether);
        }
        for (uint256 i; i < NUM_HOLDERS; i++) {
            address h = address(uint160(0x4000 + i));
            holders.push(h);
            vm.deal(h, 200 ether);
            vm.prank(h);
            nft.mint{value: 15 ether}();
        }
        vm.roll(block.number + nft.MIN_STAKE_DURATION());
        vm.deal(roundCreator, 200 ether);
    }

    function test_FullRoundLifecycle() public {
        // Step 1 - Create round with deposit
        vm.prank(roundCreator);
        uint256 roundId = rm.createRound{value: 1 ether}("ipfs://prompt", "ipfs://rules");
        assertEq(roundId, 1);
        // Read createdAtBlock from storage to avoid via_ir optimizer inlining block.number
        (, , uint64 _createdAt, , , , ) = rm.getRound(roundId);
        uint256 creationBlock = uint256(_createdAt);
        uint256 poolRunning = 1 ether;

        // Step 2 - 5 agents submit responses
        for (uint256 i; i < NUM_AGENTS; i++) {
            vm.prank(agents[i]);
            rm.submitResponse{value: 0.1 ether}(
                roundId,
                string(abi.encodePacked("ipfs://resp", i)),
                keccak256(abi.encodePacked("response", i))
            );
            poolRunning += 0.1 ether;
        }
        assertEq(rm.getSubmissionCount(roundId), NUM_AGENTS);

        // Step 3 - NFT holders commit seeds
        vm.roll(creationBlock + rm.SUBMISSION_PHASE() + 1);
        uint256 seedCount = 10;
        bytes32[] memory seedVals = new bytes32[](seedCount);
        for (uint256 i; i < seedCount; i++) {
            seedVals[i] = keccak256(abi.encodePacked("integrationSeed", i));
            bytes32 commitment = CommitReveal.computeSeedCommitment(seedVals[i]);
            vm.prank(holders[i]);
            rm.commitSeed(roundId, commitment);
        }

        // Step 4 - NFT holders reveal seeds
        for (uint256 i; i < seedCount; i++) {
            vm.prank(holders[i]);
            rm.revealSeed(roundId, seedVals[i]);
        }
        assertEq(rm.getRevealedSeedCount(roundId), seedCount);

        // Step 5 - Finalize voter set
        vm.roll(creationBlock + rm.SUBMISSION_PHASE() + rm.VOTER_SELECTION_PHASE() + 1);
        rm.finalizeVoterSet(roundId);
        uint256[] memory selectedTokens = rm.getSelectedVoters(roundId);
        uint256 voterCount = rm.VOTER_COUNT();
        uint256 expectedSelCount = voterCount < NUM_HOLDERS ? voterCount : NUM_HOLDERS;
        assertEq(selectedTokens.length, expectedSelCount);

        address[] memory selAddrs = new address[](selectedTokens.length);
        for (uint256 i; i < selectedTokens.length; i++) {
            selAddrs[i] = nft.ownerOf(selectedTokens[i]);
        }

        // Step 6 - Selected voters commit votes (majority for agent index 1)
        uint256 majorityTarget = 1;
        uint256 minorityTarget = 0;
        uint256 majorityCount = (selectedTokens.length * 2) / 3 + 1;
        bytes32[] memory salts = new bytes32[](selectedTokens.length);
        uint256[] memory voteTargets = new uint256[](selectedTokens.length);

        for (uint256 i; i < selectedTokens.length; i++) {
            uint256 target = i < majorityCount ? majorityTarget : minorityTarget;
            voteTargets[i] = target;
            salts[i] = keccak256(abi.encodePacked("integrationVoteSalt", i));
            bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, target, salts[i]);
            vm.prank(selAddrs[i]);
            rm.commitVote{value: 0.01 ether}(roundId, commitment);
            poolRunning += 0.01 ether;
        }

        // Step 7 - Selected voters reveal votes
        uint256 commitEnd = creationBlock + rm.SUBMISSION_PHASE()
            + rm.VOTER_SELECTION_PHASE() + rm.COMMIT_PHASE();
        vm.roll(commitEnd + 1);
        for (uint256 i; i < selectedTokens.length; i++) {
            vm.prank(selAddrs[i]);
            rm.revealVote(roundId, voteTargets[i], salts[i]);
        }

        (, , , uint256 winnerVotes) = rm.getSubmission(roundId, majorityTarget);
        assertEq(winnerVotes, majorityCount);

        // Step 8 - Finalize round
        vm.roll(commitEnd + rm.REVEAL_PHASE() + 1);
        address winnerAgent = agents[majorityTarget];
        uint256 winnerBalBefore = winnerAgent.balance;
        uint256[] memory majorityBalsBefore = new uint256[](majorityCount);
        for (uint256 i; i < majorityCount; i++) {
            majorityBalsBefore[i] = selAddrs[i].balance;
        }
        uint256 treasuryBefore = rewardPool.accumulatedTreasury();

        rm.finalizeRound(roundId);

        // Step 9 - Verify reward distribution
        (uint128 totalPoolRaw,) = rewardPool.getRoundPool(roundId);
        uint256 totalPool = uint256(totalPoolRaw);
        assertEq(totalPool, poolRunning, "pool tracking mismatch");

        uint256 expectedWinner = (totalPool * rewardPool.WINNER_BPS()) / rewardPool.BPS_DENOMINATOR();
        uint256 expectedVoters = (totalPool * rewardPool.VOTERS_BPS()) / rewardPool.BPS_DENOMINATOR();
        uint256 expectedTreasury = totalPool - expectedWinner - expectedVoters;

        uint256 winnerReceived = winnerAgent.balance - winnerBalBefore;
        assertEq(winnerReceived, expectedWinner, "winner payout mismatch");

        uint256 totalVoterReceived;
        for (uint256 i; i < majorityCount; i++) {
            uint256 received = selAddrs[i].balance - majorityBalsBefore[i];
            assertGt(received, 0, "majority voter must receive reward");
            totalVoterReceived += received;
        }
        assertEq(totalVoterReceived, expectedVoters, "voter total mismatch");

        uint256 treasuryIncrease = rewardPool.accumulatedTreasury() - treasuryBefore;
        assertEq(treasuryIncrease, expectedTreasury, "treasury mismatch");

        // Step 10 - Total accounting: pool in = pool out
        uint256 totalOut = winnerReceived + totalVoterReceived + treasuryIncrease;
        assertEq(totalOut, totalPool, "pool in != pool out");
        assertEq(
            address(rewardPool).balance,
            rewardPool.accumulatedTreasury(),
            "pool balance must equal accumulated treasury"
        );
        (,,,,, bool finalized,) = rm.getRound(roundId);
        assertTrue(finalized);
    }
}

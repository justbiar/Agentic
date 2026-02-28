// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "forge-std/Test.sol";
import "../../src/AgentVoterNFT.sol";
import "../../src/RoundManager.sol";
import "../../src/RewardPool.sol";
import "../../src/libraries/VoterSelection.sol";
import "../../src/libraries/CommitReveal.sol";

contract RoundPoolHandler is Test {
    RoundManager public roundManager;
    RewardPool public rewardPool;
    address internal creator;
    uint256[] public createdRounds;

    constructor(RoundManager _rm, RewardPool _rp, address _creator) {
        roundManager = _rm;
        rewardPool = _rp;
        creator = _creator;
    }

    function createRound(uint256 depositSeed) external {
        uint256 deposit = bound(depositSeed, 1 ether, 10 ether);
        vm.deal(creator, deposit);
        vm.prank(creator);
        uint256 roundId = roundManager.createRound{value: deposit}("p", "r");
        createdRounds.push(roundId);
    }

    function roundCount() external view returns (uint256) {
        return createdRounds.length;
    }

    function getTotalUndistributed() external view returns (uint256 total) {
        for (uint256 i; i < createdRounds.length; i++) {
            (uint128 amount, bool distributed) = rewardPool.getRoundPool(createdRounds[i]);
            if (!distributed) {
                total += amount;
            }
        }
    }
}

contract RoundInvariantsTest is Test {
    AgentVoterNFT internal nft;
    RewardPool internal rewardPool;
    RoundManager internal rm;
    RoundPoolHandler internal handler;
    address internal treasury = makeAddr("treasury");

    function setUp() public {
        nft = new AgentVoterNFT();
        rewardPool = new RewardPool(treasury);
        rm = new RoundManager(address(nft), address(rewardPool));
        nft.setRoundManager(address(rm));
        rewardPool.setRoundManager(address(rm));

        address creator = makeAddr("creator");
        handler = new RoundPoolHandler(rm, rewardPool, creator);

        targetContract(address(handler));
    }

    function invariant_poolBalanceSufficient() public view {
        uint256 undistributed = handler.getTotalUndistributed();
        assertGe(address(rewardPool).balance, undistributed);
    }

    // ──────────── Fuzz: Voter Selection ────────────

    function testFuzz_SameSeedSameSelection(bytes32 seed) public pure {
        uint256[] memory eligible = new uint256[](15);
        for (uint256 i; i < 15; i++) eligible[i] = i + 1;

        uint256[] memory eligibleCopy = new uint256[](15);
        for (uint256 i; i < 15; i++) eligibleCopy[i] = i + 1;

        uint256[] memory a = VoterSelection.selectVoters(eligible, seed, 7);
        uint256[] memory b = VoterSelection.selectVoters(eligibleCopy, seed, 7);

        assertEq(a.length, b.length);
        for (uint256 i; i < a.length; i++) {
            assertEq(a[i], b[i]);
        }
    }

    function testFuzz_SelectedCountEqualsMin(bytes32 seed, uint8 rawEligible) public pure {
        uint256 eligibleCount = bound(rawEligible, 1, 50);
        uint256[] memory eligible = new uint256[](eligibleCount);
        for (uint256 i; i < eligibleCount; i++) eligible[i] = i + 1;

        uint256 voterTarget = 7;
        uint256 expectedCount = voterTarget < eligibleCount ? voterTarget : eligibleCount;
        uint256[] memory selected = VoterSelection.selectVoters(eligible, seed, expectedCount);
        assertEq(selected.length, expectedCount);
    }

    function testFuzz_VoterSelectionUniqueness(bytes32 seed, uint8 rawEligible) public pure {
        uint256 eligibleCount = bound(rawEligible, 2, 50);
        uint256[] memory eligible = new uint256[](eligibleCount);
        for (uint256 i; i < eligibleCount; i++) eligible[i] = i + 1;

        uint256 selectCount = eligibleCount < 7 ? eligibleCount : 7;
        uint256[] memory selected = VoterSelection.selectVoters(eligible, seed, selectCount);

        for (uint256 i; i < selected.length; i++) {
            for (uint256 j = i + 1; j < selected.length; j++) {
                assertTrue(selected[i] != selected[j], "duplicate voter");
            }
        }
    }

    // ──────────── Fuzz: Commit-Reveal ────────────

    function testFuzz_CommitRevealSeed(bytes32 seed) public pure {
        bytes32 commitment = CommitReveal.computeSeedCommitment(seed);
        assertTrue(CommitReveal.verifySeedReveal(commitment, seed));
        if (seed != bytes32(0)) {
            assertFalse(CommitReveal.verifySeedReveal(commitment, bytes32(uint256(seed) ^ 1)));
        }
    }

    function testFuzz_CommitRevealVote(
        uint256 roundId,
        uint256 submissionIndex,
        bytes32 salt
    ) public pure {
        bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, submissionIndex, salt);
        assertTrue(CommitReveal.verifyVoteReveal(commitment, roundId, submissionIndex, salt));
        assertFalse(CommitReveal.verifyVoteReveal(commitment, roundId, submissionIndex, bytes32(uint256(salt) ^ 1)));
    }

    // ──────────── Fuzz: Distribution Accounting ────────────

    function testFuzz_DistributionTotals(uint128 rawTotal, uint8 rawVoterCount) public {
        uint256 totalAmount = bound(rawTotal, 0.1 ether, 100 ether);
        uint256 voterCount = bound(rawVoterCount, 1, 20);

        RewardPool rp = new RewardPool(treasury);
        rp.setRoundManager(address(this));

        vm.deal(address(this), totalAmount);
        rp.deposit{value: totalAmount}(1);

        address winner = makeAddr("fuzzWinner");
        address[] memory mVoters = new address[](voterCount);
        uint256[] memory stakes = new uint256[](voterCount);
        for (uint256 i; i < voterCount; i++) {
            mVoters[i] = address(uint160(0x8000 + i));
            stakes[i] = 5 ether;
        }

        rp.distributeRewards(1, winner, mVoters, stakes);

        uint256 winnerBal = winner.balance;
        uint256 votersPaid;
        for (uint256 i; i < voterCount; i++) {
            votersPaid += mVoters[i].balance;
        }
        uint256 treasuryAccum = rp.accumulatedTreasury();

        assertEq(winnerBal + votersPaid + treasuryAccum, totalAmount, "in != out");
        assertEq(address(rp).balance, treasuryAccum, "pool bal != treasury");
    }

    function testFuzz_PayoutNeverExceedsPool(uint128 rawTotal) public {
        uint256 totalAmount = bound(rawTotal, 0.1 ether, 100 ether);

        RewardPool rp = new RewardPool(treasury);
        rp.setRoundManager(address(this));

        vm.deal(address(this), totalAmount);
        rp.deposit{value: totalAmount}(1);

        address winner = makeAddr("fuzzWinner2");
        address[] memory mVoters = new address[](3);
        uint256[] memory stakes = new uint256[](3);
        for (uint256 i; i < 3; i++) {
            mVoters[i] = address(uint160(0x9000 + i));
            stakes[i] = 5 ether;
        }

        rp.distributeRewards(1, winner, mVoters, stakes);

        uint256 totalPaid = winner.balance;
        for (uint256 i; i < 3; i++) totalPaid += mVoters[i].balance;

        assertLe(totalPaid, totalAmount, "paid exceeds pool");
    }

    // ──────────── Fuzz: No Double Voting ────────────

    function testFuzz_NoDoubleVote(bytes32 salt) public {
        for (uint256 i; i < 10; i++) {
            address v = address(uint160(0x7000 + i));
            vm.deal(v, 200 ether);
            vm.prank(v);
            nft.mint{value: 15 ether}();
        }
        vm.roll(block.number + nft.MIN_STAKE_DURATION());

        address creator = makeAddr("dvCreator");
        vm.deal(creator, 10 ether);
        vm.prank(creator);
        uint256 roundId = rm.createRound{value: 1 ether}("p", "r");

        // Read createdAtBlock from storage to avoid via_ir optimizer inlining block.number
        (, , uint64 _createdAt, , , , ) = rm.getRound(roundId);
        uint256 creation = uint256(_createdAt);

        address a1 = makeAddr("dvAgent1");
        address a2 = makeAddr("dvAgent2");
        vm.deal(a1, 1 ether);
        vm.deal(a2, 1 ether);
        vm.prank(a1);
        rm.submitResponse{value: 0.1 ether}(roundId, "r1", keccak256("r1"));
        vm.prank(a2);
        rm.submitResponse{value: 0.1 ether}(roundId, "r2", keccak256("r2"));

        vm.roll(creation + rm.SUBMISSION_PHASE() + 1);

        address voter0 = address(uint160(0x7000));
        bytes32 seed = keccak256("dvseed");
        vm.prank(voter0);
        rm.commitSeed(roundId, CommitReveal.computeSeedCommitment(seed));
        vm.prank(voter0);
        rm.revealSeed(roundId, seed);

        vm.roll(creation + rm.SUBMISSION_PHASE() + rm.VOTER_SELECTION_PHASE() + 1);
        rm.finalizeVoterSet(roundId);

        uint256[] memory selected = rm.getSelectedVoters(roundId);
        address selAddr = nft.ownerOf(selected[0]);
        vm.deal(selAddr, 10 ether);

        bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, 0, salt);
        vm.prank(selAddr);
        rm.commitVote{value: 0.01 ether}(roundId, commitment);

        vm.prank(selAddr);
        vm.expectRevert(RoundManager.AlreadyCommittedVote.selector);
        rm.commitVote{value: 0.01 ether}(roundId, commitment);
    }

    receive() external payable {}
}

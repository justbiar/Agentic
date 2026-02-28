// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "forge-std/Test.sol";
import "../src/AgentVoterNFT.sol";
import "../src/RoundManager.sol";
import "../src/RewardPool.sol";
import "../src/libraries/CommitReveal.sol";

contract RoundManagerTest is Test {
    AgentVoterNFT internal nft;
    RewardPool internal rewardPool;
    RoundManager internal rm;

    address internal treasury = makeAddr("treasury");
    address internal roundCreator = makeAddr("roundCreator");

    uint256 internal constant NUM_VOTERS = 10;
    uint256 internal constant NUM_AGENTS = 5;

    address[] internal agents;
    address[] internal voters;

    function setUp() public {
        nft = new AgentVoterNFT();
        rewardPool = new RewardPool(treasury);
        rm = new RoundManager(address(nft), address(rewardPool));
        nft.setRoundManager(address(rm));
        rewardPool.setRoundManager(address(rm));

        for (uint256 i; i < NUM_AGENTS; i++) {
            address a = address(uint160(0x2000 + i));
            agents.push(a);
            vm.deal(a, 50 ether);
        }

        for (uint256 i; i < NUM_VOTERS; i++) {
            address v = address(uint160(0x1000 + i));
            voters.push(v);
            vm.deal(v, 200 ether);
            vm.prank(v);
            nft.mint{value: 15 ether}();
        }

        vm.roll(block.number + nft.MIN_STAKE_DURATION());
        vm.deal(roundCreator, 200 ether);
    }

    function _createRound() internal returns (uint256 roundId, uint256 creationBlock) {
        creationBlock = block.number;
        vm.prank(roundCreator);
        roundId = rm.createRound{value: 1 ether}("ipfs://prompt", "ipfs://rules");
    }

    function _submitResponses(uint256 roundId, uint256 count) internal {
        for (uint256 i; i < count; i++) {
            vm.prank(agents[i]);
            rm.submitResponse{value: 0.1 ether}(
                roundId,
                string(abi.encodePacked("ipfs://resp", i)),
                keccak256(abi.encodePacked("resp", i))
            );
        }
    }

    function _commitAndRevealSeeds(uint256 roundId, uint256 count) internal {
        for (uint256 i; i < count; i++) {
            bytes32 seed = keccak256(abi.encodePacked("seed", i));
            bytes32 commitment = CommitReveal.computeSeedCommitment(seed);
            vm.prank(voters[i]);
            rm.commitSeed(roundId, commitment);
            vm.prank(voters[i]);
            rm.revealSeed(roundId, seed);
        }
    }

    function _setupRoundToVoterSet()
        internal
        returns (uint256 roundId, uint256 creationBlock)
    {
        (roundId, creationBlock) = _createRound();
        _submitResponses(roundId, 3);
        vm.roll(creationBlock + rm.SUBMISSION_PHASE() + 1);
        _commitAndRevealSeeds(roundId, 5);
        vm.roll(creationBlock + rm.SUBMISSION_PHASE() + rm.VOTER_SELECTION_PHASE() + 1);
        rm.finalizeVoterSet(roundId);
    }

    function _getSelectedVoterAddresses(uint256 roundId)
        internal
        view
        returns (address[] memory addrs, uint256[] memory tokenIds)
    {
        tokenIds = rm.getSelectedVoters(roundId);
        addrs = new address[](tokenIds.length);
        for (uint256 i; i < tokenIds.length; i++) {
            addrs[i] = nft.ownerOf(tokenIds[i]);
        }
    }

    function test_CreateRound() public {
        vm.prank(roundCreator);
        uint256 roundId = rm.createRound{value: 1 ether}("ipfs://p", "ipfs://r");
        assertEq(roundId, 1);
        (address creator, uint128 deposit,,,,, ) = rm.getRound(roundId);
        assertEq(creator, roundCreator);
        assertEq(deposit, 1 ether);
    }

    function test_CreateRoundInsufficientDeposit() public {
        vm.prank(roundCreator);
        vm.expectRevert(RoundManager.InsufficientDeposit.selector);
        rm.createRound{value: 0.5 ether}("ipfs://p", "ipfs://r");
    }

    function test_SubmitResponse() public {
        (uint256 roundId,) = _createRound();
        vm.prank(agents[0]);
        rm.submitResponse{value: 0.1 ether}(roundId, "ipfs://r0", keccak256("r0"));
        assertEq(rm.getSubmissionCount(roundId), 1);
        (address agent,,, uint256 voteCount) = rm.getSubmission(roundId, 0);
        assertEq(agent, agents[0]);
        assertEq(voteCount, 0);
    }

    function test_SubmitResponseWrongPhase() public {
        (uint256 roundId, uint256 creation) = _createRound();
        vm.roll(creation + rm.SUBMISSION_PHASE() + 1);
        vm.prank(agents[0]);
        vm.expectRevert(RoundManager.InvalidPhase.selector);
        rm.submitResponse{value: 0.1 ether}(roundId, "ipfs://r0", keccak256("r0"));
    }

    function test_SubmitResponseFee() public {
        (uint256 roundId,) = _createRound();
        vm.prank(agents[0]);
        vm.expectRevert(RoundManager.SubmissionFeeRequired.selector);
        rm.submitResponse{value: 0.05 ether}(roundId, "ipfs://r0", keccak256("r0"));
    }

    function test_CommitSeed() public {
        (uint256 roundId, uint256 creation) = _createRound();
        _submitResponses(roundId, 2);
        vm.roll(creation + rm.SUBMISSION_PHASE() + 1);

        bytes32 seed = keccak256("myseed");
        bytes32 commitment = CommitReveal.computeSeedCommitment(seed);
        vm.prank(voters[0]);
        rm.commitSeed(roundId, commitment);

        (bytes32 storedCommitment, bool committed,,) = rm.seedCommitments(roundId, voters[0]);
        assertTrue(committed);
        assertEq(storedCommitment, commitment);
    }

    function test_RevealSeed() public {
        (uint256 roundId, uint256 creation) = _createRound();
        _submitResponses(roundId, 2);
        vm.roll(creation + rm.SUBMISSION_PHASE() + 1);

        bytes32 seed = keccak256("myseed");
        bytes32 commitment = CommitReveal.computeSeedCommitment(seed);
        vm.prank(voters[0]);
        rm.commitSeed(roundId, commitment);
        vm.prank(voters[0]);
        rm.revealSeed(roundId, seed);

        (,, bool revealed, bytes32 revealedSeed) = rm.seedCommitments(roundId, voters[0]);
        assertTrue(revealed);
        assertEq(revealedSeed, seed);
        assertEq(rm.getRevealedSeedCount(roundId), 1);
    }

    function test_RevealSeedWrongValue() public {
        (uint256 roundId, uint256 creation) = _createRound();
        _submitResponses(roundId, 2);
        vm.roll(creation + rm.SUBMISSION_PHASE() + 1);

        bytes32 seed = keccak256("myseed");
        bytes32 commitment = CommitReveal.computeSeedCommitment(seed);
        vm.prank(voters[0]);
        rm.commitSeed(roundId, commitment);

        vm.prank(voters[0]);
        vm.expectRevert(RoundManager.SeedCommitmentMismatch.selector);
        rm.revealSeed(roundId, keccak256("wrong"));
    }

    function test_FinalizeVoterSet() public {
        (uint256 roundId,) = _setupRoundToVoterSet();
        uint256[] memory selected = rm.getSelectedVoters(roundId);
        uint256 expected = rm.VOTER_COUNT() < NUM_VOTERS ? rm.VOTER_COUNT() : NUM_VOTERS;
        assertEq(selected.length, expected);
        (,,,,, bool finalized, bool voterSetFinalized) = rm.getRound(roundId);
        assertFalse(finalized);
        assertTrue(voterSetFinalized);
    }

    function test_CommitVote() public {
        (uint256 roundId,) = _setupRoundToVoterSet();
        (address[] memory selAddrs,) = _getSelectedVoterAddresses(roundId);

        bytes32 salt = keccak256("salt0");
        bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, 0, salt);
        vm.prank(selAddrs[0]);
        rm.commitVote{value: 0.01 ether}(roundId, commitment);

        (bytes32 stored, bool committed,,) = rm.voteCommitments(roundId, selAddrs[0]);
        assertTrue(committed);
        assertEq(stored, commitment);
    }

    function test_CommitVoteNotSelected() public {
        (uint256 roundId,) = _setupRoundToVoterSet();
        uint256[] memory selected = rm.getSelectedVoters(roundId);

        address nonSelected;
        for (uint256 i; i < voters.length; i++) {
            bool found;
            uint256 tokenId = i + 1;
            for (uint256 j; j < selected.length; j++) {
                if (selected[j] == tokenId) { found = true; break; }
            }
            if (!found) { nonSelected = voters[i]; break; }
        }
        require(nonSelected != address(0), "all voters selected");

        vm.prank(nonSelected);
        vm.expectRevert(RoundManager.NotSelectedVoter.selector);
        rm.commitVote{value: 0.01 ether}(roundId, keccak256("anything"));
    }

    function test_RevealVote() public {
        (uint256 roundId, uint256 creation) = _setupRoundToVoterSet();
        (address[] memory selAddrs,) = _getSelectedVoterAddresses(roundId);

        bytes32 salt = keccak256("salt0");
        bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, 0, salt);
        vm.prank(selAddrs[0]);
        rm.commitVote{value: 0.01 ether}(roundId, commitment);

        uint256 commitEnd = creation + rm.SUBMISSION_PHASE()
            + rm.VOTER_SELECTION_PHASE() + rm.COMMIT_PHASE();
        vm.roll(commitEnd + 1);

        vm.prank(selAddrs[0]);
        rm.revealVote(roundId, 0, salt);

        (, bool committed, bool revealed, uint256 votedFor) =
            rm.voteCommitments(roundId, selAddrs[0]);
        assertTrue(committed);
        assertTrue(revealed);
        assertEq(votedFor, 0);
    }

    function test_RevealVoteWrongSalt() public {
        (uint256 roundId, uint256 creation) = _setupRoundToVoterSet();
        (address[] memory selAddrs,) = _getSelectedVoterAddresses(roundId);

        bytes32 salt = keccak256("salt0");
        bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, 0, salt);
        vm.prank(selAddrs[0]);
        rm.commitVote{value: 0.01 ether}(roundId, commitment);

        uint256 commitEnd = creation + rm.SUBMISSION_PHASE()
            + rm.VOTER_SELECTION_PHASE() + rm.COMMIT_PHASE();
        vm.roll(commitEnd + 1);

        vm.prank(selAddrs[0]);
        vm.expectRevert(RoundManager.VoteCommitmentMismatch.selector);
        rm.revealVote(roundId, 0, keccak256("wrongsalt"));
    }

    function test_FinalizeRound() public {
        (uint256 roundId, uint256 creation) = _setupRoundToVoterSet();
        (address[] memory selAddrs,) = _getSelectedVoterAddresses(roundId);
        uint256 selLen = selAddrs.length;

        bytes32[] memory salts = new bytes32[](selLen);
        for (uint256 i; i < selLen; i++) {
            salts[i] = keccak256(abi.encodePacked("finSalt", i));
            bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, 1, salts[i]);
            vm.prank(selAddrs[i]);
            rm.commitVote{value: 0.01 ether}(roundId, commitment);
        }

        uint256 commitEnd = creation + rm.SUBMISSION_PHASE()
            + rm.VOTER_SELECTION_PHASE() + rm.COMMIT_PHASE();
        vm.roll(commitEnd + 1);

        for (uint256 i; i < selLen; i++) {
            vm.prank(selAddrs[i]);
            rm.revealVote(roundId, 1, salts[i]);
        }

        vm.roll(commitEnd + rm.REVEAL_PHASE() + 1);

        address winnerAgent = agents[1];
        uint256 winnerBalBefore = winnerAgent.balance;
        rm.finalizeRound(roundId);

        (,,,,, bool finalized,) = rm.getRound(roundId);
        assertTrue(finalized);
        assertGt(winnerAgent.balance, winnerBalBefore);
    }

    function test_NonRevealSlash() public {
        (uint256 roundId, uint256 creation) = _setupRoundToVoterSet();
        (address[] memory selAddrs, uint256[] memory selTokens) =
            _getSelectedVoterAddresses(roundId);
        uint256 selLen = selAddrs.length;

        bytes32[] memory salts = new bytes32[](selLen);
        for (uint256 i; i < selLen; i++) {
            salts[i] = keccak256(abi.encodePacked("slashSalt", i));
            bytes32 commitment = CommitReveal.computeVoteCommitment(roundId, 0, salts[i]);
            vm.prank(selAddrs[i]);
            rm.commitVote{value: 0.01 ether}(roundId, commitment);
        }

        uint256 commitEnd = creation + rm.SUBMISSION_PHASE()
            + rm.VOTER_SELECTION_PHASE() + rm.COMMIT_PHASE();
        vm.roll(commitEnd + 1);

        for (uint256 i; i < selLen - 1; i++) {
            vm.prank(selAddrs[i]);
            rm.revealVote(roundId, 0, salts[i]);
        }

        vm.roll(commitEnd + rm.REVEAL_PHASE() + 1);

        uint256 lastToken = selTokens[selLen - 1];
        (uint128 stakeBefore,) = nft.getStakeInfo(lastToken);

        rm.finalizeRound(roundId);

        (uint128 stakeAfter,) = nft.getStakeInfo(lastToken);
        uint256 slashAmt = rm.SLASH_AMOUNT();
        uint256 expectedSlash = slashAmt > stakeBefore ? stakeBefore : slashAmt;
        assertEq(stakeBefore - stakeAfter, expectedSlash);
    }

    function test_CancelRoundNoSubmissions() public {
        (uint256 roundId, uint256 creation) = _createRound();
        vm.roll(creation + rm.SUBMISSION_PHASE() + 1);

        rm.cancelRound(roundId);

        (,,, RoundManager.RoundState state,, bool finalized,) = rm.getRound(roundId);
        assertEq(uint256(state), uint256(RoundManager.RoundState.CANCELLED));
        assertTrue(finalized);
    }

    function test_RoundTimeouts() public {
        (uint256 roundId, uint256 creation) = _createRound();
        _submitResponses(roundId, 2);

        vm.roll(creation + rm.SUBMISSION_PHASE() + 1);
        vm.prank(agents[2]);
        vm.expectRevert(RoundManager.InvalidPhase.selector);
        rm.submitResponse{value: 0.1 ether}(roundId, "late", keccak256("late"));

        vm.roll(creation + rm.SUBMISSION_PHASE() + rm.VOTER_SELECTION_PHASE() + 1);
        bytes32 seed = keccak256("late_seed");
        vm.prank(voters[0]);
        vm.expectRevert(RoundManager.InvalidPhase.selector);
        rm.commitSeed(roundId, CommitReveal.computeSeedCommitment(seed));
    }
}

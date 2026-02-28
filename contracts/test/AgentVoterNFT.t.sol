// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "forge-std/Test.sol";
import "../src/AgentVoterNFT.sol";

contract AgentVoterNFTTest is Test {
    AgentVoterNFT internal nft;

    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal roundManagerAddr = makeAddr("roundManager");

    function setUp() public {
        nft = new AgentVoterNFT();
        nft.setRoundManager(roundManagerAddr);
        vm.deal(alice, 200 ether);
        vm.deal(bob, 200 ether);
    }

    function test_MintWithCorrectPayment() public {
        vm.prank(alice);
        nft.mint{value: 10 ether}();
        assertEq(nft.ownerOf(1), alice);
        assertEq(nft.totalSupply(), 1);
        (uint128 stakeAmt,) = nft.getStakeInfo(1);
        assertEq(stakeAmt, 0);
    }

    function test_MintWithExcessGoesToStake() public {
        vm.prank(alice);
        nft.mint{value: 15 ether}();
        assertEq(nft.ownerOf(1), alice);
        (uint128 stakeAmt, uint128 stakedAt) = nft.getStakeInfo(1);
        assertEq(stakeAmt, 5 ether);
        assertEq(uint256(stakedAt), block.number);
    }

    function test_MintInsufficientPayment() public {
        vm.prank(alice);
        vm.expectRevert(AgentVoterNFT.InsufficientMintPayment.selector);
        nft.mint{value: 9 ether}();
    }

    function test_AddStake() public {
        vm.prank(alice);
        nft.mint{value: 10 ether}();
        vm.prank(alice);
        nft.addStake{value: 7 ether}(1);
        (uint128 stakeAmt, uint128 stakedAt) = nft.getStakeInfo(1);
        assertEq(stakeAmt, 7 ether);
        assertEq(uint256(stakedAt), block.number);
    }

    function test_WithdrawStake() public {
        vm.prank(alice);
        nft.mint{value: 20 ether}();
        uint256 balBefore = alice.balance;
        vm.prank(alice);
        nft.withdrawStake(1, 5 ether);
        (uint128 stakeAmt,) = nft.getStakeInfo(1);
        assertEq(stakeAmt, 5 ether);
        assertEq(alice.balance, balBefore + 5 ether);
    }

    function test_WithdrawBelowMinStake() public {
        vm.prank(alice);
        nft.mint{value: 15 ether}();
        vm.prank(alice);
        vm.expectRevert(AgentVoterNFT.BelowMinStake.selector);
        nft.withdrawStake(1, 3 ether);
    }

    function test_IsEligibleVoter() public {
        vm.prank(alice);
        nft.mint{value: 15 ether}();
        vm.roll(block.number + nft.MIN_STAKE_DURATION());
        assertTrue(nft.isEligibleVoter(1));
    }

    function test_IsNotEligibleBeforeDuration() public {
        vm.prank(alice);
        nft.mint{value: 15 ether}();
        assertFalse(nft.isEligibleVoter(1));
        vm.roll(block.number + nft.MIN_STAKE_DURATION() - 1);
        assertFalse(nft.isEligibleVoter(1));
    }

    function test_TransferResetsStakedAt() public {
        vm.prank(alice);
        nft.mint{value: 15 ether}();
        vm.roll(block.number + nft.MIN_STAKE_DURATION());
        assertTrue(nft.isEligibleVoter(1));

        vm.prank(alice);
        nft.transferFrom(alice, bob, 1);
        assertEq(nft.ownerOf(1), bob);
        assertFalse(nft.isEligibleVoter(1));
        (, uint128 stakedAt) = nft.getStakeInfo(1);
        assertEq(uint256(stakedAt), block.number);
    }

    function test_SlashStake() public {
        vm.prank(alice);
        nft.mint{value: 15 ether}();
        vm.prank(roundManagerAddr);
        nft.slashStake(1, 2 ether);
        (uint128 stakeAmt,) = nft.getStakeInfo(1);
        assertEq(stakeAmt, 3 ether);
    }

    function test_SlashOnlyByRoundManager() public {
        vm.prank(alice);
        nft.mint{value: 15 ether}();
        vm.prank(alice);
        vm.expectRevert(AgentVoterNFT.OnlyRoundManager.selector);
        nft.slashStake(1, 2 ether);
    }
}

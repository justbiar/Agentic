// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "forge-std/Script.sol";
import "../src/AgentVoterNFT.sol";
import "../src/RewardPool.sol";
import "../src/RoundManager.sol";

contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        vm.startBroadcast(deployerKey);

        AgentVoterNFT nft = new AgentVoterNFT();
        RewardPool pool = new RewardPool(deployer);
        RoundManager manager = new RoundManager(address(nft), address(pool));

        nft.setRoundManager(address(manager));
        pool.setRoundManager(address(manager));

        vm.stopBroadcast();

        console.log("AgentVoterNFT:", address(nft));
        console.log("RewardPool:   ", address(pool));
        console.log("RoundManager: ", address(manager));
    }
}

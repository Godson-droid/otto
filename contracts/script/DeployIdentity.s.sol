// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {AgentIdentityRegistry} from "../src/AgentIdentityRegistry.sol";

/// @notice Deploys Otto's AgentIdentityRegistry (the ERC-8004 shaped identity
///         registry for Otto's agents). It binds to nothing at deployment; the
///         AgentBudget contract is linked per identity at registration.
contract DeployIdentity is Script {
    function run() external returns (AgentIdentityRegistry registry) {
        vm.startBroadcast();
        registry = new AgentIdentityRegistry();
        vm.stopBroadcast();

        console.log("chainId                ", block.chainid);
        console.log("AgentIdentityRegistry  ", address(registry));
    }
}

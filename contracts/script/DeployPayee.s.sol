// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {PayeeRegistry} from "../src/PayeeRegistry.sol";
import {PayeeIdentityGate} from "../src/PayeeIdentityGate.sol";

/// @notice Deploys Otto's PayeeRegistry (payee identities, the companion to
///         AgentIdentityRegistry) and the PayeeIdentityGate that payment flows
///         read `isRegistered` from, pointed at the fresh registry.
contract DeployPayee is Script {
    function run() external returns (PayeeRegistry registry, PayeeIdentityGate gate) {
        vm.startBroadcast();
        registry = new PayeeRegistry();
        gate = new PayeeIdentityGate(address(registry));
        vm.stopBroadcast();

        console.log("chainId          ", block.chainid);
        console.log("PayeeRegistry    ", address(registry));
        console.log("PayeeIdentityGate", address(gate));
    }
}

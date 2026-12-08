// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {OttoSmartAccount, IEntryPoint4337} from "../src/OttoSmartAccount.sol";

/// @notice Deploys one OttoSmartAccount against the canonical ERC-4337
///         EntryPoint v0.7. The account owner is read from the
///         OTTO_ACCOUNT_OWNER env var (the key that will sign user
///         operations). Stops on any chain where the EntryPoint is missing.
contract DeploySmartAccount is Script {
    address constant ENTRYPOINT_V07 = 0x0000000071727De22E5E9d8BAf0edAc6f37da032;

    function run() external returns (OttoSmartAccount account) {
        require(ENTRYPOINT_V07.code.length > 0, "EntryPoint v0.7 not found on this chain.");
        address owner = vm.envAddress("OTTO_ACCOUNT_OWNER");

        vm.startBroadcast();
        account = new OttoSmartAccount(IEntryPoint4337(ENTRYPOINT_V07), owner);
        vm.stopBroadcast();

        console.log("chainId         ", block.chainid);
        console.log("entryPoint      ", ENTRYPOINT_V07);
        console.log("owner           ", owner);
        console.log("OttoSmartAccount", address(account));
    }
}

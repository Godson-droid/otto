// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SessionKeys, IPayeeGate} from "../src/SessionKeys.sol";

/// @notice Deploys SessionKeys, bound to the real tUSD8 and to the deployed
///         PayeeIdentityGate (the fail closed payee identity adapter). Stops
///         on any chain where either is missing, rather than bind sessions
///         to a token anyone can mint or a gate that is not there.
contract DeploySession is Script {
    address constant AEVUM_TUSD8 = 0x456569838f1d43009A91ebA4263147Afd7233483;
    address constant PAYEE_GATE = 0xB5B4726F096245aC75056E7649d72bed5587f763;

    function run() external returns (SessionKeys sessions) {
        require(AEVUM_TUSD8.code.length > 0, "tUSD8 not found on this chain. Check the RPC (Aevum testnet is 44005).");
        require(PAYEE_GATE.code.length > 0, "PayeeIdentityGate not found on this chain.");

        vm.startBroadcast();
        sessions = new SessionKeys(IERC20(AEVUM_TUSD8), IPayeeGate(PAYEE_GATE));
        vm.stopBroadcast();

        console.log("chainId    ", block.chainid);
        console.log("token      ", AEVUM_TUSD8);
        console.log("payeeGate  ", PAYEE_GATE);
        console.log("SessionKeys", address(sessions));
    }
}

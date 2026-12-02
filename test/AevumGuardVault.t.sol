// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {AevumGuardVault} from "../src/AevumGuardVault.sol";

/// @notice Mock 6-decimal tUSD8 token matching Aevum Testnet decimals
contract MockTUSD8 is ERC20 {
    constructor() ERC20("Test USD8", "tUSD8") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract AevumGuardVaultTest is Test {
    MockTUSD8 public tusd8;
    AevumGuardVault public vault;

    address public owner = address(this);
    address public guardian = makeAddr("guardian");
    address public aiAgent = makeAddr("aiAgent");
    address public merchant = makeAddr("merchant");
    address public attacker = makeAddr("attacker");

    uint256 public constant COLD_SPLIT_BPS = 8_000; // 80% Cold Reserve, 20% Hot Operational
    uint256 public constant UNLOCK_DELAY = 1 hours;
    uint256 public constant INITIAL_DEPOSIT = 1_000e6; // 1,000 tUSD8
    uint256 public constant DAILY_CAP = 50e6;          // 50 tUSD8 daily limit

    function setUp() public {
        tusd8 = new MockTUSD8();
        vault = new AevumGuardVault(address(tusd8), guardian, COLD_SPLIT_BPS, UNLOCK_DELAY);

        tusd8.mint(owner, INITIAL_DEPOSIT);
        tusd8.approve(address(vault), INITIAL_DEPOSIT);
    }

    function test_DepositAndRouteSplitsAccurately() public {
        vault.depositAndRoute(INITIAL_DEPOSIT);

        assertEq(vault.coldReserveBalance(), 800e6, "Cold reserve should be 80%");
        assertEq(vault.hotOperationalBalance(), 200e6, "Hot pocket should be 20%");
        assertEq(tusd8.balanceOf(address(vault)), INITIAL_DEPOSIT);
    }

    function test_ScopedAgentSpendWithinDailyCap() public {
        vault.depositAndRoute(INITIAL_DEPOSIT);
        vault.configureSpender(aiAgent, DAILY_CAP);

        vm.prank(aiAgent);
        vault.executeScopedSpend(merchant, 30e6);

        assertEq(tusd8.balanceOf(merchant), 30e6);
        assertEq(vault.hotOperationalBalance(), 170e6);
    }

    function test_RevertWhenAgentExceedsDailyCap() public {
        vault.depositAndRoute(INITIAL_DEPOSIT);
        vault.configureSpender(aiAgent, DAILY_CAP);

        vm.startPrank(aiAgent);
        vault.executeScopedSpend(merchant, 40e6);

        vm.expectRevert("Exceeds daily spend cap");
        vault.executeScopedSpend(merchant, 15e6); // 40 + 15 > 50 cap
        vm.stopPrank();
    }

    function test_DailyCapResetsAfter24Hours() public {
        vault.depositAndRoute(INITIAL_DEPOSIT);
        vault.configureSpender(aiAgent, DAILY_CAP);

        vm.prank(aiAgent);
        vault.executeScopedSpend(merchant, 50e6);

        // Advance time by 24 hours + 1 second
        vm.warp(block.timestamp + 1 days + 1);

        vm.prank(aiAgent);
        vault.executeScopedSpend(merchant, 25e6);

        assertEq(tusd8.balanceOf(merchant), 75e6);
    }

    function test_InstantSpenderRevocation() public {
        vault.depositAndRoute(INITIAL_DEPOSIT);
        vault.configureSpender(aiAgent, DAILY_CAP);

        // Guardian revokes the compromised agent immediately
        vm.prank(guardian);
        vault.revokeSpender(aiAgent);

        vm.prank(aiAgent);
        vm.expectRevert("Spender not authorized");
        vault.executeScopedSpend(merchant, 10e6);
    }

    function test_TimeLockedColdReserveWithdrawal() public {
        vault.depositAndRoute(INITIAL_DEPOSIT);
        vault.requestReserveWithdrawal(500e6);

        // Attempting early withdrawal must revert
        vm.expectRevert("Cooling-off period active");
        vault.executeReserveWithdrawal(owner);

        // Advance past the cooling-off period
        vm.warp(block.timestamp + UNLOCK_DELAY + 1);
        vault.executeReserveWithdrawal(owner);

        assertEq(vault.coldReserveBalance(), 300e6);
        assertEq(tusd8.balanceOf(owner), 500e6);
    }

    function test_EmergencyFreezeCancelsWithdrawalAndBlocksUnfreezeByOwner() public {
        vault.depositAndRoute(INITIAL_DEPOSIT);
        vault.configureSpender(aiAgent, DAILY_CAP);
        vault.requestReserveWithdrawal(500e6);

        // Guardian triggers emergency kill switch
        vm.prank(guardian);
        vault.emergencyFreeze();

        assertTrue(vault.isFrozen());

        // Agent spend is blocked while frozen
        vm.prank(aiAgent);
        vm.expectRevert("Vault is frozen");
        vault.executeScopedSpend(merchant, 10e6);

        // Owner cannot unilaterally unfreeze
        vm.expectRevert("Only guardian can unfreeze");
        vault.unfreezeVault();

        // Guardian unfreezes, and previously queued withdrawal remains cancelled
        vm.prank(guardian);
        vault.unfreezeVault();

        assertFalse(vault.isFrozen());
        vm.expectRevert("No pending withdrawal");
        vault.executeReserveWithdrawal(owner);
    }

    function test_RevertUnauthorizedCalls() public {
        vm.prank(attacker);
        vm.expectRevert("Not owner");
        vault.configureSpender(attacker, 100e6);

        vm.prank(attacker);
        vm.expectRevert("Not authorized");
        vault.emergencyFreeze();
    }
}

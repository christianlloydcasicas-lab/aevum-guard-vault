// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title AevumGuardVault
/// @notice Non-custodial tUSD8 treasury with automated cold/hot routing, scoped daily agent spend caps,
///         time-locked cold reserve withdrawals, and an instant Guardian circuit breaker.
contract AevumGuardVault is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    address public owner;
    address public guardian;

    uint256 public coldSplitBps; // e.g., 8000 = 80% Cold Reserve, 20% Hot Operational
    uint256 public unlockDelay;  // Cooling-off delay in seconds for Cold Reserve withdrawals
    bool public isFrozen;

    uint256 public coldReserveBalance;
    uint256 public hotOperationalBalance;

    struct SpenderPolicy {
        bool isAuthorized;
        uint256 dailyLimit;
        uint256 spentToday;
        uint256 lastResetTimestamp;
    }

    struct WithdrawalRequest {
        uint256 amount;
        uint256 unlockTime;
        bool pending;
    }

    mapping(address => SpenderPolicy) public spenderPolicies;
    WithdrawalRequest public pendingWithdrawal;

    event DepositedAndRouted(address indexed sender, uint256 totalAmount, uint256 toCold, uint256 toHot);
    event SpenderConfigured(address indexed spender, uint256 dailyLimit);
    event SpenderRevoked(address indexed spender);
    event ScopedSpendExecuted(address indexed spender, address indexed recipient, uint256 amount, uint256 remainingToday);
    event ReserveWithdrawalQueued(uint256 amount, uint256 unlockTime);
    event ReserveWithdrawalExecuted(address indexed recipient, uint256 amount);
    event EmergencyFrozen(address indexed triggeredBy);
    event VaultUnfrozen(address indexed approvedBy);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyOwnerOrGuardian() {
        require(msg.sender == owner || msg.sender == guardian, "Not authorized");
        _;
    }

    modifier notFrozen() {
        require(!isFrozen, "Vault is frozen");
        _;
    }

    constructor(address _token, address _guardian, uint256 _coldSplitBps, uint256 _unlockDelay) {
        require(_token != address(0) && _guardian != address(0), "Invalid address");
        require(_coldSplitBps <= 10_000, "Invalid split bps");
        token = IERC20(_token);
        owner = msg.sender;
        guardian = _guardian;
        coldSplitBps = _coldSplitBps;
        unlockDelay = _unlockDelay;
    }

    /// @notice Deposits tUSD8 and splits it automatically between Cold Reserve and Hot Operational pockets.
    function depositAndRoute(uint256 amount) external nonReentrant notFrozen {
        require(amount > 0, "Zero amount");
        token.safeTransferFrom(msg.sender, address(this), amount);

        uint256 toCold = (amount * coldSplitBps) / 10_000;
        uint256 toHot = amount - toCold;

        coldReserveBalance += toCold;
        hotOperationalBalance += toHot;

        emit DepositedAndRouted(msg.sender, amount, toCold, toHot);
    }

    /// @notice Grants or updates a daily spending allowance for an AI agent or sub-wallet.
    function configureSpender(address spender, uint256 dailyLimit) external onlyOwner notFrozen {
        require(spender != address(0), "Invalid spender");
        spenderPolicies[spender] = SpenderPolicy({
            isAuthorized: true,
            dailyLimit: dailyLimit,
            spentToday: 0,
            lastResetTimestamp: block.timestamp
        });
        emit SpenderConfigured(spender, dailyLimit);
    }

    /// @notice Instantly revokes an agent or operator's permission.
    function revokeSpender(address spender) external onlyOwnerOrGuardian {
        delete spenderPolicies[spender];
        emit SpenderRevoked(spender);
    }

    /// @notice Executes a capped payment from the Hot Operational pocket.
    function executeScopedSpend(address recipient, uint256 amount) external nonReentrant notFrozen {
        require(recipient != address(0), "Invalid recipient");
        SpenderPolicy storage policy = spenderPolicies[msg.sender];
        require(policy.isAuthorized, "Spender not authorized");

        // 24-hour rolling spend window intentionally relies on block.timestamp
        // forge-lint: disable-next-line(block-timestamp)
        if (block.timestamp >= policy.lastResetTimestamp + 1 days) {
            policy.spentToday = 0;
            policy.lastResetTimestamp = block.timestamp;
        }

        require(policy.spentToday + amount <= policy.dailyLimit, "Exceeds daily spend cap");
        require(amount <= hotOperationalBalance, "Insufficient hot balance");

        policy.spentToday += amount;
        hotOperationalBalance -= amount;
        token.safeTransfer(recipient, amount);

        emit ScopedSpendExecuted(msg.sender, recipient, amount, policy.dailyLimit - policy.spentToday);
    }

    /// @notice Queues a time-locked withdrawal from the Cold Reserve.
    function requestReserveWithdrawal(uint256 amount) external onlyOwner notFrozen {
        require(!pendingWithdrawal.pending, "Withdrawal already pending");
        require(amount > 0 && amount <= coldReserveBalance, "Invalid reserve amount");

        uint256 unlockTime = block.timestamp + unlockDelay;
        pendingWithdrawal = WithdrawalRequest({
            amount: amount,
            unlockTime: unlockTime,
            pending: true
        });

        emit ReserveWithdrawalQueued(amount, unlockTime);
    }

    /// @notice Completes a queued Cold Reserve withdrawal once the cooling-off delay passes.
    function executeReserveWithdrawal(address recipient) external nonReentrant onlyOwner notFrozen {
        require(recipient != address(0), "Invalid recipient");
        require(pendingWithdrawal.pending, "No pending withdrawal");
        // Multi-minute/hour cooling-off window intentionally relies on block.timestamp
        // forge-lint: disable-next-line(block-timestamp)
        require(block.timestamp >= pendingWithdrawal.unlockTime, "Cooling-off period active");

        uint256 amount = pendingWithdrawal.amount;
        delete pendingWithdrawal;

        coldReserveBalance -= amount;
        token.safeTransfer(recipient, amount);

        emit ReserveWithdrawalExecuted(recipient, amount);
    }

    /// @notice Instant zero-delay kill switch callable by Owner or Guardian; cancels queued withdrawals.
    function emergencyFreeze() external onlyOwnerOrGuardian {
        isFrozen = true;
        delete pendingWithdrawal;
        emit EmergencyFrozen(msg.sender);
    }

    /// @notice Unfreezes the vault; requires Guardian approval to prevent single-key override.
    function unfreezeVault() external {
        require(msg.sender == guardian, "Only guardian can unfreeze");
        isFrozen = false;
        emit VaultUnfrozen(msg.sender);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Context} from "@openzeppelin/contracts/utils/Context.sol";
import {GoodBuildContext} from "./goodbuild/GoodBuildContext.sol";

/// @title Sunrise Circle: a weekly G$ savings circle
/// @notice Up to 12 members join with their own wallet. Everyone pays the same fixed contribution in G$
/// every week. Once the circle is full and every member has paid for the week, the whole pot goes to the
/// next member in joining order. The contract only holds a week's contributions until that payout.
contract SavingsCircle is Ownable, ReentrancyGuard, GoodBuildContext {
    using SafeERC20 for IERC20;

    /// @notice The G$ token this circle takes contributions in.
    IERC20 public immutable gd;
    /// @notice The fixed amount each member pays every week, in the token's smallest unit.
    uint256 public immutable contribution;
    /// @notice How many seats the circle has (12).
    uint8 public immutable maxMembers;

    /// @notice Members in joining order: index 0 is seat 1.
    address[] private _members;
    /// @notice Seat number of a wallet, 0 when the wallet is not a member.
    mapping(address => uint256) private _seatOf;
    /// @notice Whether a member has paid for a given week.
    mapping(uint256 => mapping(address => bool)) private _paidFor;
    /// @notice How many members have paid for a given week.
    mapping(uint256 => uint256) private _paidCountBy;
    /// @notice The last week a member received the pot, 0 if they never have.
    mapping(address => uint256) private _lastTurn;
    /// @notice The member who received the pot for a given week, so a week can never pay twice.
    mapping(uint256 => address) private _recipientOf;

    /// @notice The week being paid into right now, starting at 1.
    uint256 public week = 1;
    /// @notice The week whose pot is ready to be released, 0 when nothing is waiting.
    uint256 public activeWeek;
    /// @notice Running total of G$ paid out in pots.
    uint256 public totalPaidOut;
    /// @notice Number of payouts released so far.
    uint256 public payoutCount;

    event Joined(uint256 indexed seat, address indexed member, string name);
    event Paid(address indexed member, uint256 indexed week, uint256 amount);
    event Payout(uint256 indexed week, address indexed recipient, uint256 amount);

    error NotGoodDollar();
    error AlreadyMember();
    error CircleFull();
    error NotMember();
    error WrongAmount(uint256 sent, uint256 expected);
    error AlreadyPaid();
    error CircleNotFull();
    error NothingToRelease();
    error NotAllowed();
    error TransferFailed();
    error EmptyName();

    /// @param gd_ The G$ token (GoodDollar) on this chain.
    /// @param contribution_ The fixed weekly contribution in the token's smallest unit.
    /// @param maxMembers_ The number of seats in the circle.
    constructor(IERC20 gd_, uint256 contribution_, uint8 maxMembers_) Ownable(msg.sender) {
        if (address(gd_) == address(0)) revert NotGoodDollar();
        if (contribution_ == 0) revert WrongAmount(0, 1);
        if (maxMembers_ == 0) revert CircleNotFull();
        gd = gd_;
        contribution = contribution_;
        maxMembers = maxMembers_;
    }

    // ---------------------------------------------------------------- membership

    /// @notice Take the next open seat in the circle.
    /// @param name The name shown next to the seat.
    function joinCircle(string calldata name) external {
        _join(name, _msgSender());
    }

    /// @notice Take the next open seat, registering `member` as the seat holder.
    /// @dev Kept so a forwarder can join on a member's behalf; in normal use `member` is the caller.
    /// @param name The name shown next to the seat.
    /// @param member The wallet that will hold the seat.
    function joinAs(string calldata name, address member) external {
        address caller = _msgSender();
        if (member == address(0)) member = caller;
        if (member != caller && caller != owner()) revert NotAllowed();
        _join(name, member);
    }

    function _join(string calldata name, address member) private {
        if (bytes(name).length == 0) revert EmptyName();
        if (_seatOf[member] != 0) revert AlreadyMember();
        if (_members.length >= maxMembers) revert CircleFull();
        _members.push(member);
        uint256 seat = _members.length;
        _seatOf[member] = seat;
        emit Joined(seat, member, name);
    }

    // ---------------------------------------------------------------- paying in

    /// @notice Pay the weekly contribution for the current week.
    /// @dev Approve the circle for `contribution` G$ first, or use the one-step
    /// G$ transferAndCall path through {onTokenTransfer}.
    function pay() external nonReentrant {
        address payer = _msgSender();
        gd.safeTransferFrom(payer, address(this), contribution);
        _credit(payer);
    }

    /// @notice One-step G$ payment: call G$ `transferAndCall(circle, contribution, "")`.
    /// @dev Reverts unless the G$ token itself is calling, and unless the amount is exactly the contribution.
    function onTokenTransfer(address from, uint256 amount, bytes calldata) external returns (bool) {
        if (msg.sender != address(gd)) revert NotGoodDollar();
        if (amount != contribution) revert WrongAmount(amount, contribution);
        _credit(from);
        return true;
    }

    function _credit(address payer) private {
        uint256 seat = _seatOf[payer];
        if (seat == 0) revert NotMember();
        if (_members.length != maxMembers) revert CircleNotFull();
        uint256 wk = week;
        if (_paidFor[wk][payer]) revert AlreadyPaid();
        _paidFor[wk][payer] = true;
        _paidCountBy[wk] += 1;
        emit Paid(payer, wk, contribution);
        if (_paidCountBy[wk] == maxMembers) activeWeek = wk;
    }

    // ---------------------------------------------------------------- paying out

    /// @notice Send the week's pot to the next member in joining order.
    /// @dev Callable by the owner or by the next recipient once every member has paid.
    function release() external nonReentrant {
        uint256 wk = activeWeek;
        if (wk == 0) revert NothingToRelease();
        address recipient = nextRecipient();
        if (recipient == address(0)) revert NothingToRelease();
        if (_msgSender() != owner() && _msgSender() != recipient) revert NotAllowed();

        uint256 pot = _members.length * contribution;
        if (gd.balanceOf(address(this)) < pot) revert TransferFailed();

        activeWeek = 0;
        _recipientOf[wk] = recipient;
        _lastTurn[recipient] = wk;
        totalPaidOut += pot;
        payoutCount += 1;
        week = wk + 1;

        gd.safeTransfer(recipient, pot);
        emit Payout(wk, recipient, pot);
    }

    // ---------------------------------------------------------------- views

    /// @notice Whose turn it is: the lowest seat that has not had a turn yet, otherwise the
    /// member whose turn was longest ago.
    function nextRecipient() public view returns (address) {
        uint256 len = _members.length;
        if (len == 0) return address(0);
        if (len < maxMembers) return address(0);
        for (uint256 i = 0; i < len; i += 1) {
            if (_lastTurn[_members[i]] == 0) return _members[i];
        }
        address earliest = _members[0];
        uint256 earliestTurn = _lastTurn[earliest];
        for (uint256 i = 1; i < len; i += 1) {
            address m = _members[i];
            if (_lastTurn[m] < earliestTurn) {
                earliest = m;
                earliestTurn = _lastTurn[m];
            }
        }
        return earliest;
    }

    /// @notice How many members have paid for the current week.
    function paidCount() external view returns (uint256) {
        return _paidCountBy[week];
    }

    /// @notice How many members have paid for a given week.
    function paidCountFor(uint256 wk) external view returns (uint256) {
        return _paidCountBy[wk];
    }

    /// @notice Whether a member has paid for the current week.
    function hasPaid(address member) external view returns (bool) {
        return _paidFor[week][member];
    }

    /// @notice Whether a member has paid for a given week.
    function hasPaidFor(uint256 wk, address member) external view returns (bool) {
        return _paidFor[wk][member];
    }

    /// @notice All members in seat order.
    function members() external view returns (address[] memory) {
        return _members;
    }

    /// @notice How many seats are taken.
    function memberCount() external view returns (uint256) {
        return _members.length;
    }

    /// @notice The wallet in a 1-based seat, or the zero address.
    function memberAt(uint256 seat) external view returns (address) {
        if (seat == 0 || seat > _members.length) return address(0);
        return _members[seat - 1];
    }

    /// @notice A wallet's seat number, 0 when it is not a member.
    function seatOf(address member) external view returns (uint256) {
        return _seatOf[member];
    }

    /// @notice Whether a member has already received a pot.
    function hasHadTurn(address member) external view returns (bool) {
        return _lastTurn[member] != 0;
    }

    /// @notice The week a member last received the pot, 0 if never.
    function lastTurnOf(address member) external view returns (uint256) {
        return _lastTurn[member];
    }

    /// @notice The size of a full pot: every seat paid once.
    function pot() public view returns (uint256) {
        return uint256(maxMembers) * contribution;
    }

    /// @notice Who received the pot for a given week, or the zero address if that week has not paid out.
    function recipientOf(uint256 wk) external view returns (address) {
        return _recipientOf[wk];
    }

    /// @notice The last `limit` payouts, newest first, so the UI can build an activity list.
    function recentPayouts(uint256 limit)
        external
        view
        returns (address[] memory who, uint256[] memory weekNumbers, uint256[] memory amounts)
    {
        uint256 total = payoutCount;
        uint256 n = limit < total ? limit : total;
        who = new address[](n);
        weekNumbers = new uint256[](n);
        amounts = new uint256[](n);
        uint256 potSize = pot();
        for (uint256 i = 0; i < n; i += 1) {
            uint256 wk = total - i;
            weekNumbers[i] = wk;
            who[i] = _recipientOf[wk];
            amounts[i] = potSize;
        }
    }

    // ---------------------------------------------------------------- context

    function _msgSender() internal view override(Context, GoodBuildContext) returns (address) {
        return GoodBuildContext._msgSender();
    }

    function _msgData() internal view override(Context, GoodBuildContext) returns (bytes calldata) {
        return GoodBuildContext._msgData();
    }

    function _contextSuffixLength() internal view override(Context, GoodBuildContext) returns (uint256) {
        return GoodBuildContext._contextSuffixLength();
    }
}

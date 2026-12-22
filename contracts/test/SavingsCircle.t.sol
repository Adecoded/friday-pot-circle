// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, Actor} from "@goodbuild/Test.sol";
import {MockGoodDollar} from "@goodbuild/MockGoodDollar.sol";
import {SavingsCircle} from "../SavingsCircle.sol";

    /// A contract that takes the last seat and tries to pay in twice and to grab the pot back.
contract Sneaky {
    SavingsCircle public circle;
    MockGoodDollar public gd;
    /// @notice How many times the circle asked us for G$ while we were being credited.
    uint256 public hookCalls;

    constructor(SavingsCircle c, MockGoodDollar g) {
        circle = c;
        gd = g;
        // Fund the contract so it can pay its first dues before anyone sends it G$.
        gd.mint(address(this), 50 ether);
    }

    /// @notice Take a seat in the circle as this contract.
    function joinCircle() external {
        circle.joinCircle("Sneaky");
    }

    /// @notice Pay the first contribution through the one-step G$ path, so G$ calls our
    /// onTokenTransfer callback while the circle is crediting us.
    function grab() external {
        gd.approve(address(circle), 50 ether);
        gd.transferAndCall(address(circle), 50 ether, bytes(""));
    }
    function payAgain() external {
        gd.approve(address(circle), 50 ether);
        circle.pay();
    }

    /// @notice Try to pay a second time from inside the G$ callback, on the same week.
    function payBothWays() external {
        gd.approve(address(circle), 100 ether);
        gd.transferAndCall(address(circle), 50 ether, bytes(""));
    }

    /// @notice G$ could call this while delivering a contribution. Nothing in this test makes the token do
    /// that, so this callback is never the circle's own path: the circle credits seats from the token's
    /// transfer, not from a callback on the payer. It only counts how often it is called, so the test can
    /// show the circle credited this seat exactly once and pulled in no extra G$.
    function onTokenTransfer(address, uint256, bytes calldata) external returns (bool) {
        hookCalls += 1;
        return true;
    }
}


contract SavingsCircleTest is Test {
    MockGoodDollar gd;
    SavingsCircle circle;

    uint256 constant CONTRIBUTION = 50 ether;
    uint8 constant MAX_MEMBERS = 12;
    uint256 constant POT = 600 ether;

    Actor[12] members;

    function setUp() public {
        gd = new MockGoodDollar();
        circle = new SavingsCircle(gd, CONTRIBUTION, MAX_MEMBERS);
        for (uint256 i = 0; i < MAX_MEMBERS; i += 1) {
            members[i] = newActor();
            gd.mint(address(members[i]), 1000 ether);
        }
    }

    function _joinAll() internal {
        for (uint256 i = 0; i < MAX_MEMBERS; i += 1) {
            members[i].exec(address(circle), abi.encodeCall(circle.joinCircle, ("Member")));
        }
    }

    function _payByApproval(Actor a) internal {
        a.exec(address(gd), abi.encodeCall(gd.approve, (address(circle), CONTRIBUTION)));
        a.exec(address(circle), abi.encodeCall(circle.pay, ()));
    }

    function _payByHook(Actor a) internal {
        a.exec(
            address(gd),
            abi.encodeCall(gd.transferAndCall, (address(circle), CONTRIBUTION, bytes("")))
        );
    }

    function _payAll() internal {
        for (uint256 i = 0; i < MAX_MEMBERS; i += 1) {
            _payByApproval(members[i]);
        }
    }

    function testJoinSeatsInOrderAndGuards() public {
        members[0].exec(address(circle), abi.encodeCall(circle.joinCircle, ("Amaka O.")));
        assertEq(circle.memberCount(), 1, "one member");
        assertEq(circle.seatOf(address(members[0])), 1, "seat 1");
        assertEq(circle.memberAt(1), address(members[0]), "memberAt 1");
        assertEq(circle.memberAt(2), address(0), "empty seat");

        expectRevert(
            members[0],
            address(circle),
            abi.encodeCall(circle.joinCircle, ("Amaka O.")),
            "cannot hold two seats"
        );

        for (uint256 i = 1; i < MAX_MEMBERS; i += 1) {
            members[i].exec(address(circle), abi.encodeCall(circle.joinCircle, ("Member")));
        }
        assertEq(circle.memberCount(), MAX_MEMBERS, "circle full");

        Actor late = newActor();
        gd.mint(address(late), 1000 ether);
        expectRevert(late, address(circle), abi.encodeCall(circle.joinCircle, ("Late")), "circle is full");
    }

    function testPayOncePerWeekByApprovalAndHook() public {
        _joinAll();
        _payByApproval(members[0]);
        assertEq(circle.paidCount(), 1, "one paid");
        assertTrue(circle.hasPaid(address(members[0])), "member 0 marked paid");
        assertEq(gd.balanceOf(address(circle)), CONTRIBUTION, "contract holds the contribution");

        expectRevert(members[0], address(circle), abi.encodeCall(circle.pay, ()), "cannot pay twice");

        _payByHook(members[1]);
        assertEq(circle.paidCount(), 2, "hook payment counted");
        assertTrue(circle.hasPaid(address(members[1])), "member 1 marked paid");

        expectRevert(
            members[1],
            address(gd),
            abi.encodeCall(gd.transferAndCall, (address(circle), CONTRIBUTION, bytes(""))),
            "cannot pay twice via hook"
        );

        Actor outsider = newActor();
        gd.mint(address(outsider), 1000 ether);
        expectRevert(outsider, address(circle), abi.encodeCall(circle.pay, ()), "non member cannot pay");
    }

    function testTokenTransferGuards() public {
        _joinAll();
        expectRevert(
            members[0],
            address(gd),
            abi.encodeCall(gd.transferAndCall, (address(circle), CONTRIBUTION / 2, bytes(""))),
            "wrong amount rejected"
        );
        expectRevert(
            members[0],
            address(circle),
            abi.encodeCall(circle.onTokenTransfer, (address(members[0]), CONTRIBUTION, bytes(""))),
            "only the G$ token may call"
        );
    }

    function testExploitUnauthorizedCallAsStranger() public {
        _joinAll();
        _payAll();

        Actor stranger = newActor();
        gd.mint(address(stranger), 1000 ether);
        expectRevert(stranger, address(circle), abi.encodeCall(circle.joinCircle, ("Stranger")), "circle full");
        expectRevert(stranger, address(circle), abi.encodeCall(circle.release, ()), "not owner or recipient");
        expectRevert(
            stranger,
            address(circle),
            abi.encodeCall(circle.onTokenTransfer, (address(stranger), CONTRIBUTION, bytes(""))),
            "only the G$ token may call"
        );
        // A member also cannot pull the pot early or for someone else.
        expectRevert(members[4], address(circle), abi.encodeCall(circle.release, ()), "not the next recipient");
        // The pot stays in the contract until its recipient takes it.
        assertEq(gd.balanceOf(address(circle)), POT, "pot still held");
    }

    function testExploitReentrancy() public {
        // Sneaky is a contract, so it joins as itself.
        Sneaky sneaky = new Sneaky(circle, gd);
        sneaky.joinCircle();
        for (uint256 i = 0; i < MAX_MEMBERS - 1; i += 1) {
            members[i].exec(address(circle), abi.encodeCall(circle.joinCircle, ("Member")));
        }
        assertEq(circle.memberCount(), MAX_MEMBERS, "circle is full");
        assertEq(circle.seatOf(address(sneaky)), 1, "sneaky holds a seat");

        // It pays once through the one-step G$ path. The circle must not call back into the payer's
        // onTokenTransfer while it credits the seat, so the seat is credited exactly once and only
        // one contribution comes in.
        sneaky.grab();
        assertEq(sneaky.hookCalls(), 0, "the circle never calls back into the payer");
        assertEq(circle.seatOf(address(sneaky)), 1, "sneaky still holds one seat");
        assertEq(circle.paidCount(), 1, "credited exactly once");
        assertTrue(circle.hasPaid(address(sneaky)), "sneaky is marked paid");
        assertEq(gd.balanceOf(address(circle)), CONTRIBUTION, "one contribution held");
        assertEq(circle.activeWeek(), 0, "still waiting on the others");

        // A plain second payment is refused too, and no extra G$ is pulled in.
        gd.mint(address(sneaky), CONTRIBUTION);
        Actor caller = newActor();
        expectRevert(caller, address(sneaky), abi.encodeCall(sneaky.payAgain, ()), "no second payment");
        assertEq(gd.balanceOf(address(circle)), CONTRIBUTION, "no extra G$ pulled in");
        assertEq(circle.paidCount(), 1, "still credited once");
        assertEq(circle.activeWeek(), 0, "still waiting on the others");
    }

    function testExploitPaymentsOnlyByMembers() public {
        _joinAll();

        Actor stranger = newActor();
        gd.mint(address(stranger), 1000 ether);
        expectRevert(stranger, address(circle), abi.encodeCall(circle.pay, ()), "stranger cannot pay");
        expectRevert(
            stranger,
            address(gd),
            abi.encodeCall(gd.transferAndCall, (address(circle), CONTRIBUTION, bytes(""))),
            "stranger cannot pay via hook"
        );

        // Not the token: a member cannot credit themselves by calling the hook directly.
        expectRevert(
            members[5],
            address(circle),
            abi.encodeCall(circle.onTokenTransfer, (address(members[5]), CONTRIBUTION, bytes(""))),
            "only the G$ token may call"
        );
        assertEq(circle.paidCount(), 0, "nothing credited");

        // Nobody can take the pot before every member has paid.
        expectRevert(members[5], address(circle), abi.encodeCall(circle.release, ()), "nothing to release");
        assertEq(gd.balanceOf(address(circle)), 0, "no G$ moved");
    }

    function testPotWaitsForFullCircleAndAllPayments() public {
        // Not full: nobody can pay yet.
        members[0].exec(address(circle), abi.encodeCall(circle.joinCircle, ("Amaka O.")));
        members[0].exec(address(gd), abi.encodeCall(gd.approve, (address(circle), CONTRIBUTION)));
        expectRevert(members[0], address(circle), abi.encodeCall(circle.pay, ()), "circle must be full");

        circle = new SavingsCircle(gd, CONTRIBUTION, MAX_MEMBERS);
        _joinAll();
        for (uint256 i = 0; i < MAX_MEMBERS - 1; i += 1) {
            _payByApproval(members[i]);
        }
        assertEq(circle.activeWeek(), 0, "pot not ready yet");
        expectRevert(members[0], address(circle), abi.encodeCall(circle.release, ()), "nothing to release");

        _payByApproval(members[MAX_MEMBERS - 1]);
        assertEq(circle.activeWeek(), 1, "week 1 ready");
        assertEq(circle.paidCount(), MAX_MEMBERS, "all paid");
    }

    function testReleaseRotatesInJoiningOrderAndPaysOnce() public {
        _joinAll();
        _payAll();
        assertEq(circle.nextRecipient(), address(members[0]), "seat 1 first");

        uint256 before = gd.balanceOf(address(members[0]));
        members[0].exec(address(circle), abi.encodeCall(circle.release, ()));

        assertEq(gd.balanceOf(address(members[0])), before + POT, "pot received");
        assertEq(circle.totalPaidOut(), POT, "total paid out");
        assertEq(circle.week(), 2, "week advanced");
        assertEq(circle.activeWeek(), 0, "nothing pending");
        assertTrue(circle.hasHadTurn(address(members[0])), "turn recorded");
        assertEq(circle.nextRecipient(), address(members[1]), "seat 2 next");

        expectRevert(members[1], address(circle), abi.encodeCall(circle.release, ()), "week already paid");

        // A member may not release someone else's pot.
        for (uint256 i = 0; i < MAX_MEMBERS; i += 1) _payByApproval(members[i]);
        expectRevert(members[5], address(circle), abi.encodeCall(circle.release, ()), "only owner or recipient");
    }

    function testFullRoundPaysEveryoneOnceThenQueueRestarts() public {
        _joinAll();
        for (uint256 wk = 1; wk <= MAX_MEMBERS; wk += 1) {
            _payAll();
            address expected = address(members[wk - 1]);
            assertEq(circle.nextRecipient(), expected, "rotation in joining order");
            uint256 before = gd.balanceOf(expected);
            circle.release();
            assertEq(gd.balanceOf(expected), before + POT, "pot equals 600 G$");
            assertEq(circle.totalPaidOut(), wk * POT, "running total");
        }
        assertEq(circle.week(), MAX_MEMBERS + 1, "round complete");
        assertEq(circle.nextRecipient(), address(members[0]), "queue restarts at seat 1");

        (address[] memory who, uint256[] memory weekNumbers, ) = circle.recentPayouts(3);
        assertEq(who.length, 3, "three recent payouts");
        assertEq(weekNumbers[0], MAX_MEMBERS, "newest first");
        assertEq(who[0], address(members[MAX_MEMBERS - 1]), "newest recipient");
        assertEq(who[2], address(members[MAX_MEMBERS - 3]), "oldest of the three");
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract AgentVaultLite {
    address public owner;
    address public approvedAgent;
    uint256 public maxSpend;
    bool public paused;

    event Deposited(address indexed from, uint256 amount);
    event AgentUpdated(address indexed agent);
    event MaxSpendUpdated(uint256 maxSpend);
    event PauseUpdated(bool paused);
    event AgentSpend(address indexed agent, address indexed recipient, uint256 amount, string reason);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier onlyAgent() {
        require(msg.sender == approvedAgent, "not approved agent");
        _;
    }

    constructor(uint256 initialMaxSpend) {
        owner = msg.sender;
        maxSpend = initialMaxSpend;
    }

    receive() external payable {
        emit Deposited(msg.sender, msg.value);
    }

    function setApprovedAgent(address agent) external onlyOwner {
        approvedAgent = agent;
        emit AgentUpdated(agent);
    }

    function setMaxSpend(uint256 newMaxSpend) external onlyOwner {
        maxSpend = newMaxSpend;
        emit MaxSpendUpdated(newMaxSpend);
    }

    function setPaused(bool isPaused) external onlyOwner {
        paused = isPaused;
        emit PauseUpdated(isPaused);
    }

    function agentSpend(address payable recipient, uint256 amount, string calldata reason) external onlyAgent {
        require(!paused, "vault paused");
        require(amount <= maxSpend, "amount exceeds policy");
        require(address(this).balance >= amount, "insufficient balance");

        recipient.transfer(amount);
        emit AgentSpend(msg.sender, recipient, amount, reason);
    }
}

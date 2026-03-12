const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MaintenanceLedger", function () {
  let contract;

  beforeEach(async function () {
    const Factory = await ethers.getContractFactory("MaintenanceLedger");
    contract = await Factory.deploy();
    await contract.waitForDeployment();
  });

  it("starts with zero records", async function () {
    expect(await contract.recordCount()).to.equal(0n);
  });

  it("logs an event and retrieves it", async function () {
    await contract.logEvent("RLR-001", "CRITICAL_WARNING", 42n);
    const records = await contract.getRecords();
    expect(records.length).to.equal(1);
    expect(records[0].rollerId).to.equal("RLR-001");
    expect(records[0].eventType).to.equal("CRITICAL_WARNING");
    expect(records[0].predictedRUL).to.equal(42n);
  });

  it("emits EventLogged – verifies index, rollerId, eventType, predictedRUL", async function () {
    const tx = await contract.logEvent("RLR-002", "ANOMALY_DETECTED", 75n);
    const receipt = await tx.wait();
    // Parse the EventLogged event from the receipt
    const iface = contract.interface;
    const log = receipt.logs.find(l => {
      try { iface.parseLog(l); return true; } catch { return false; }
    });
    const parsed = iface.parseLog(log);
    expect(parsed.args[0]).to.equal(0n);          // index
    expect(parsed.args[1]).to.equal("RLR-002");   // rollerId
    expect(parsed.args[2]).to.equal("ANOMALY_DETECTED"); // eventType
    expect(parsed.args[3]).to.equal(75n);         // predictedRUL
    expect(parsed.args[4]).to.be.gt(0n);          // timestamp > 0
  });

  it("accumulates multiple records", async function () {
    await contract.logEvent("RLR-001", "WARNING", 120n);
    await contract.logEvent("RLR-002", "CRITICAL_WARNING", 30n);
    await contract.logEvent("RLR-003", "ANOMALY_DETECTED", 5n);
    expect(await contract.recordCount()).to.equal(3n);
  });
});

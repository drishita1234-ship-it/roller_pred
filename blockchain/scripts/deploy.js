/**
 * deploy.js – Deploys the MaintenanceLedger contract to localhost Hardhat node.
 *
 * Usage:
 *   1. Start node:    npm run node
 *   2. Deploy:        npm run deploy:local
 *
 * After deployment the contract address is written to:
 *   ../backend/contract_address.txt
 * so that blockchain.py can load it automatically.
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`\n🔗 Deploying MaintenanceLedger with account: ${deployer.address}`);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`   Account balance: ${ethers.formatEther(balance)} ETH\n`);

  const MaintenanceLedger = await ethers.getContractFactory("MaintenanceLedger");
  const contract = await MaintenanceLedger.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log(`✅ MaintenanceLedger deployed to: ${address}`);

  // ── Persist address for backend consumption ──────────────────────────────
  const addrFile = path.resolve(__dirname, "../../backend/contract_address.txt");
  fs.writeFileSync(addrFile, address, "utf8");
  console.log(`📝 Contract address saved to: ${addrFile}`);

  // ── Persist ABI for backend consumption ─────────────────────────────────
  const artifactPath = path.resolve(
    __dirname,
    "../artifacts/contracts/MaintenanceLedger.sol/MaintenanceLedger.json"
  );
  const destAbi = path.resolve(__dirname, "../../backend/MaintenanceLedger_abi.json");

  if (fs.existsSync(artifactPath)) {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    fs.writeFileSync(destAbi, JSON.stringify(artifact.abi, null, 2), "utf8");
    console.log(`📝 ABI saved to: ${destAbi}`);
  } else {
    console.warn("⚠️  Artifact not found yet – run compile first.");
  }

  console.log("\n🚀 Deployment complete. You can now start the FastAPI backend.\n");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

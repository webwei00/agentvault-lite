const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const root = path.resolve(__dirname, "..");
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const config = packageJson.vault;

  if (!config || !config.contract) {
    throw new Error("Missing vault.contract in package.json.");
  }

  const [deployer] = await hre.ethers.getSigners();
  if (!deployer) {
    throw new Error("Set PRIVATE_KEY in .env before deploying.");
  }

  const args = config.initialMaxSpendEth ? [hre.ethers.parseEther(config.initialMaxSpendEth)] : [];
  const factory = await hre.ethers.getContractFactory(config.contract);
  const contract = await factory.deploy(...args);
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  const tx = contract.deploymentTransaction();
  const network = await hre.ethers.provider.getNetwork();

  const deployment = {
    project: config.project,
    contract: config.contract,
    network: "Bohr / BOT Chain Testnet",
    chainId: Number(network.chainId),
    deployer: deployer.address,
    address,
    transactionHash: tx ? tx.hash : null,
    explorerAddress: `https://scan.bohr.life/address/${address}`,
    explorerTransaction: tx ? `https://scan.bohr.life/tx/${tx.hash}` : null,
    deployedAt: new Date().toISOString()
  };

  const deploymentsDir = path.join(root, "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  fs.writeFileSync(path.join(deploymentsDir, "bohr-testnet.json"), `${JSON.stringify(deployment, null, 2)}\n`);

  console.log(`${deployment.project} deployed`);
  console.log(`Address: ${deployment.address}`);
  console.log(`Transaction: ${deployment.transactionHash}`);
  console.log(`Explorer: ${deployment.explorerAddress}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

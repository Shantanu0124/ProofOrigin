const hre = require("hardhat");

async function main() {
  const ProofOrigin = await hre.ethers.getContractFactory("ProofOrigin");

  const contract = await ProofOrigin.deploy();

  await contract.waitForDeployment();

  console.log("ProofOrigin deployed to:", await contract.getAddress());

  console.log("Deployer:", (await hre.ethers.getSigners())[0].address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
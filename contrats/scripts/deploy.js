const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const { ethers, network, artifacts } = hre;
  const [deployer] = await ethers.getSigners();
  console.log("Réseau      :", network.name);
  console.log("Déployeur   :", deployer.address);

  const c = await ethers.deployContract("CertificateRegistry", [deployer.address, deployer.address]);
  await c.waitForDeployment();
  const address = await c.getAddress();
  const txHash = c.deploymentTransaction().hash;
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  console.log("Contrat     :", address);
  console.log("Transaction :", txHash);
  console.log("chainId     :", chainId);
  console.log("ADMIN       :", await c.hasRole(await c.DEFAULT_ADMIN_ROLE(), deployer.address));
  console.log("ISSUER      :", await c.hasRole(await c.ISSUER_ROLE(), deployer.address));

  const { abi } = await artifacts.readArtifact("CertificateRegistry");
  const root = path.join(__dirname, "..", "..");
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  };
  write(path.join(root, "abi", "CertificateRegistry.json"), abi);
  write(path.join(root, "deployments", `${network.name}.json`), { address, txHash, chainId });
  // configuration lue par l'application et par verifier.js
  write(path.join(root, "app-delivrance", "public", "config.json"), { address, chainId, abi });
}
main().catch((e) => { console.error(e); process.exitCode = 1; });

// Scénario 4 : un compte sans ISSUER_ROLE tente d'émettre
const { ethers, network } = require("hardhat");
const config = require("../../app-delivrance/public/config.json");

async function main() {
  // Sur Geth : compte du nœud Ministère (8546). Sur Hardhat : 2e compte de test.
  const intrus = ["pow", "poa"].includes(network.name)
    ? await new ethers.JsonRpcProvider("http://127.0.0.1:8546").getSigner()
    : (await ethers.getSigners())[1];
  const c = new ethers.Contract(config.address, config.abi, intrus);
  console.log("Compte testé :", await intrus.getAddress());
  try {
    await c.issue.staticCall(ethers.id("intrus"));
    console.log("ANOMALIE : émission acceptée");
    process.exitCode = 1;
  } catch (e) {
    console.log("Émission refusée :", e.revert?.name ?? e.shortMessage ?? e.message);
  }
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });

// PDF=../fixtures/diplomes/diplome-01.pdf [PREUVE=preuve.json] npx hardhat run scripts/verifier.js --network poa
const fs = require("fs");
const { ethers } = require("hardhat");
const config = require("../../app-delivrance/public/config.json");

async function main() {
  const { PDF, PREUVE, RPC } = process.env;
  if (!PDF) throw new Error("Indiquer PDF=chemin/du/fichier.pdf");
  // En TP, lire sur le nœud Vérificateur : RPC=http://127.0.0.1:8547
  const provider = RPC ? new ethers.JsonRpcProvider(RPC) : ethers.provider;
  const c = new ethers.Contract(config.address, config.abi, provider);
  const hash = ethers.sha256(fs.readFileSync(PDF));
  let status;
  if (PREUVE) {
    const p = JSON.parse(fs.readFileSync(PREUVE));
    if (p.chainId !== config.chainId || p.contractAddress !== config.address)
      throw new Error("La preuve vise un autre réseau ou un autre contrat");
    status = await c.verifyBatch(p.batchId, hash, p.proof);
  } else {
    status = await c.verifyIndividual(hash);
  }
  console.log("SHA-256  :", hash);
  console.log("Résultat :", ["INCONNU / PREUVE INVALIDE", "VALIDE", "RÉVOQUÉ"][Number(status)]);
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });

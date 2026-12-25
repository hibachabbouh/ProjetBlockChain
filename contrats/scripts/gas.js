const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");
const { StandardMerkleTree } = require("@openzeppelin/merkle-tree");

async function main() {
  const [me] = await ethers.getSigners();
  const rows = ["N,individuel_gas,lot_gas"];
  for (const n of [1, 10, 50, 100]) {
    // contrat neuf à chaque taille : mesures indépendantes
    const c = await ethers.deployContract("CertificateRegistry", [me.address, me.address]);
    await c.waitForDeployment();
    const hashes = Array.from({ length: n }, (_, i) => ethers.id(`diplome-${n}-${i}`));
    let total = 0n;
    for (const x of hashes) total += (await (await c.issue(x)).wait()).gasUsed;
    const tree = StandardMerkleTree.of(hashes.map((x) => [x]), ["bytes32"]);
    const batch = (await (await c.issueBatch(ethers.id(`lot-${n}`), tree.root)).wait()).gasUsed;
    rows.push(`${n},${total},${batch}`);
    console.log(`N=${n}  individuel=${total}  lot=${batch}`);
  }
  const dir = path.join(__dirname, "..", "..", "mesures");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `gas-${network.name}.csv`), rows.join("\n") + "\n");
}
main().catch((e) => { console.error(e); process.exitCode = 1; });

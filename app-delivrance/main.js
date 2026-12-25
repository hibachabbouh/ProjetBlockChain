import { ethers } from "ethers";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const $ = (id) => document.getElementById(id);
const log = (m) => ($("log").textContent += m + "\n");
const RPC = "http://127.0.0.1:8545"; // nœud Université

async function contract() {
  const config = await (await fetch("/config.json")).json();
  const provider = new ethers.JsonRpcProvider(RPC);
  const c = new ethers.Contract(config.address, config.abi, await provider.getSigner());
  return { c, config };
}

// le PDF reste dans le navigateur : seule son empreinte est envoyée
async function selected() {
  const files = [...$("pdfs").files];
  if (!files.length) throw new Error("Sélectionner au moins un PDF");
  return Promise.all(files.map(async (f) => ({
    name: f.name,
    hash: ethers.sha256(new Uint8Array(await f.arrayBuffer())),
  })));
}

function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = name;
  a.click();
}

function run(id, action) {
  $(id).onclick = async () => {
    $("log").textContent = "";
    try { await action(); }
    catch (e) { log("ERREUR : " + (e.revert?.args?.[0] ?? e.revert?.name ?? e.shortMessage ?? e.message)); }
  };
}

run("issue", async () => {
  const { c } = await contract();
  for (const d of await selected()) {
    const receipt = await (await c.issue(d.hash)).wait();
    log(`${d.name} émis\n  sha256 ${d.hash}\n  tx ${receipt.hash}`);
  }
});

run("batch", async () => {
  const { c, config } = await contract();
  const docs = await selected();
  const tree = StandardMerkleTree.of(docs.map((d) => [d.hash]), ["bytes32"]);
  const batchId = ethers.hexlify(ethers.randomBytes(32));
  const receipt = await (await c.issueBatch(batchId, tree.root)).wait();
  log(`Lot de ${docs.length} diplômes émis\n  batchId ${batchId}\n  racine ${tree.root}\n  tx ${receipt.hash}`);
  for (const d of docs) {
    download(d.name.replace(/\.pdf$/i, "") + ".preuve.json", {
      version: 1, batchId, sha256: d.hash, proof: tree.getProof([d.hash]),
      root: tree.root, contractAddress: config.address, chainId: config.chainId,
    });
    await new Promise((r) => setTimeout(r, 300)); // évite le blocage des téléchargements
  }
});

run("revoke", async () => {
  const { c } = await contract();
  const [d, extra] = await selected();
  if (extra) throw new Error("Un seul PDF pour la révocation");
  const reason = $("reason").value.trim();
  const file = $("proofFile").files[0];
  let tx;
  if (file) {
    const p = JSON.parse(await file.text());
    tx = await c.revokeBatch(p.batchId, d.hash, p.proof, reason);
  } else {
    tx = await c.revokeIndividual(d.hash, reason);
  }
  log(`${d.name} révoqué\n  tx ${(await tx.wait()).hash}`);
});

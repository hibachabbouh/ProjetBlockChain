import { Contract, JsonRpcProvider, isAddress } from "ethers";
import registryAbi from "../abi/CertificateRegistry.json";
import powDeployment from "../deployments/pow.json";
import poaDeployment from "../deployments/poa.json";
import "./style.css";

const deployments = {
  pow: { label: "PoW", ...powDeployment },
  poa: { label: "PoA (Clique)", ...poaDeployment },
};

const form = document.getElementById("verify-form");
const networkInput = document.getElementById("network");
const pdfInput = document.getElementById("pdf");
const proofInput = document.getElementById("proof");
const verifyButton = document.getElementById("verify");
const result = document.getElementById("result");
const resultLabel = document.getElementById("result-label");
const resultDetail = document.getElementById("result-detail");
const resultHash = document.getElementById("result-hash");

const statusLabels = [
  "INCONNU / PREUVE INVALIDE",
  "VALIDE",
  "RÉVOQUÉ",
];
const bytes32Pattern = /^0x[0-9a-fA-F]{64}$/;

function showResult(kind, label, detail, hash = "") {
  result.hidden = false;
  result.className = `result ${kind}`;
  resultLabel.textContent = label;
  resultDetail.textContent = detail;
  resultHash.textContent = hash ? `SHA-256 : ${hash}` : "";
}

function invalidProof(reason, hash) {
  showResult("unknown", statusLabels[0], reason, hash);
}

function sha256Hex(buffer) {
  return crypto.subtle.digest("SHA-256", buffer).then((digest) => {
    const bytes = Array.from(new Uint8Array(digest));
    return `0x${bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  });
}

function validateProof(proof, hash, deployment) {
  if (!proof || typeof proof !== "object" || Array.isArray(proof)) {
    return "Le JSON de preuve doit contenir un objet.";
  }
  if (proof.version !== 1) return "Version de preuve inconnue.";
  if (!Number.isInteger(proof.chainId) || proof.chainId !== deployment.chainId) {
    return "La preuve cible un autre chainId.";
  }
  if (
    typeof proof.contractAddress !== "string" ||
    !isAddress(proof.contractAddress) ||
    proof.contractAddress.toLowerCase() !== deployment.address.toLowerCase()
  ) {
    return "La preuve cible une autre adresse de contrat.";
  }
  if (typeof proof.sha256 !== "string" || proof.sha256.toLowerCase() !== hash.toLowerCase()) {
    return "L’empreinte de la preuve ne correspond pas au PDF sélectionné.";
  }
  if (
    typeof proof.batchId !== "string" ||
    !bytes32Pattern.test(proof.batchId) ||
    typeof proof.root !== "string" ||
    !bytes32Pattern.test(proof.root) ||
    !Array.isArray(proof.proof) ||
    !proof.proof.every((item) => typeof item === "string" && bytes32Pattern.test(item))
  ) {
    return "Le JSON ne contient pas une preuve Merkle valide.";
  }
  return null;
}

async function readProof(file) {
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error("Le fichier de preuve n’est pas un JSON valide.");
  }
}

async function verify() {
  const pdf = pdfInput.files?.[0];
  if (!pdf) {
    showResult("error", "FICHIER MANQUANT", "Sélectionne le PDF du diplôme.");
    return;
  }

  const deployment = deployments[networkInput.value];
  if (!deployment || !isAddress(deployment.address)) {
    showResult("error", "CONFIGURATION INVALIDE", "L’adresse du contrat sélectionné est invalide.");
    return;
  }

  const hash = await sha256Hex(await pdf.arrayBuffer());
  const proofFile = proofInput.files?.[0];
  let proof;

  if (proofFile) {
    try {
      proof = await readProof(proofFile);
    } catch (error) {
      invalidProof(error.message, hash);
      return;
    }
    const reason = validateProof(proof, hash, deployment);
    if (reason) {
      invalidProof(reason, hash);
      return;
    }
  }

  const provider = new JsonRpcProvider(`${window.location.origin}/rpc`);
  try {
    const chain = await provider.getNetwork();
    if (Number(chain.chainId) !== deployment.chainId) {
      showResult("error", "MAUVAIS RÉSEAU", `Chain ID reçu : ${chain.chainId}; attendu : ${deployment.chainId}.`, hash);
      return;
    }

    const code = await provider.getCode(deployment.address);
    if (code === "0x") {
      showResult(
        "error",
        "CONTRAT ABSENT",
        `Aucun contrat à ${deployment.address} sur le RPC Vérificateur. Vérifie que le réseau choisi est démarré et que le déploiement y existe.`,
        hash,
      );
      return;
    }

    const contract = new Contract(deployment.address, registryAbi, provider);
    let status;
    if (proof) {
      const storedRoot = await contract.batchRoot(proof.batchId);
      if (storedRoot.toLowerCase() !== proof.root.toLowerCase()) {
        invalidProof("La racine du JSON ne correspond pas au lot enregistré sur la chaîne.", hash);
        return;
      }
      status = Number(await contract.verifyBatch(proof.batchId, hash, proof.proof));
    } else {
      status = Number(await contract.verifyIndividual(hash));
    }

    if (!Number.isInteger(status) || status < 0 || status >= statusLabels.length) {
      throw new Error(`Statut de contrat inattendu : ${status}`);
    }
    const kind = status === 1 ? "valid" : status === 2 ? "revoked" : "unknown";
    showResult(kind, statusLabels[status], `${deployment.label} — lecture seule, sans transaction.`, hash);
  } finally {
    await provider.destroy();
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  verifyButton.disabled = true;
  showResult("unknown", "VÉRIFICATION EN COURS", "Calcul de l’empreinte et lecture du registre…");
  try {
    await verify();
  } catch (error) {
    showResult("error", "ERREUR DE VÉRIFICATION", error.shortMessage ?? error.message);
  } finally {
    verifyButton.disabled = false;
  }
});

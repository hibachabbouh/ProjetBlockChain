const { expect } = require("chai");
const { ethers } = require("hardhat");
const { StandardMerkleTree } = require("@openzeppelin/merkle-tree");

const h = (t) => ethers.sha256(ethers.toUtf8Bytes(t));
const [UNKNOWN, VALID, REVOKED] = [0n, 1n, 2n];

describe("CertificateRegistry", () => {
  let c, admin, other, tree, hashes;
  const batchId = h("promo-2026");

  beforeEach(async () => {
    [admin, other] = await ethers.getSigners();
    c = await ethers.deployContract("CertificateRegistry", [admin.address, admin.address]);
    hashes = ["a", "b", "c", "d", "e"].map(h);
    tree = StandardMerkleTree.of(hashes.map((x) => [x]), ["bytes32"]);
  });
  const proof = (x) => tree.getProof([x]);

  it("1. émet un diplôme", async () => {
    await expect(c.issue(h("x"))).to.emit(c, "CertificateIssued").withArgs(h("x"), admin.address);
  });
  it("2. rejette la double émission", async () => {
    await c.issue(h("x"));
    await expect(c.issue(h("x"))).to.be.revertedWith("Diplome deja emis");
  });
  it("3. rejette un compte non autorisé", async () => {
    await expect(c.connect(other).issue(h("x")))
      .to.be.revertedWithCustomError(c, "AccessControlUnauthorizedAccount");
  });
  it("4. vérifie un diplôme", async () => {
    await c.issue(h("x"));
    expect(await c.verifyIndividual(h("x"))).to.equal(VALID);
    expect(await c.verifyIndividual(h("y"))).to.equal(UNKNOWN);
  });
  it("5. révoque un diplôme", async () => {
    await c.issue(h("x"));
    await expect(c.revokeIndividual(h("x"), "erreur"))
      .to.emit(c, "CertificateRevoked")
      .withArgs(h("x"), ethers.ZeroHash, admin.address, "erreur");
  });
  it("6. signale un diplôme révoqué", async () => {
    await c.issue(h("x"));
    await c.revokeIndividual(h("x"), "erreur");
    expect(await c.verifyIndividual(h("x"))).to.equal(REVOKED);
  });
  it("7. accepte une preuve de Merkle valide (JS -> Solidity)", async () => {
    await expect(c.issueBatch(batchId, tree.root)).to.emit(c, "BatchIssued");
    for (const x of hashes) expect(await c.verifyBatch(batchId, x, proof(x))).to.equal(VALID);
  });
  it("8. rejette une preuve de Merkle incorrecte", async () => {
    await c.issueBatch(batchId, tree.root);
    expect(await c.verifyBatch(batchId, hashes[0], proof(hashes[1]))).to.equal(UNKNOWN);
    expect(await c.verifyBatch(h("autre"), hashes[0], proof(hashes[0]))).to.equal(UNKNOWN);
  });
  it("révoque un seul diplôme d'un lot", async () => {
    await c.issueBatch(batchId, tree.root);
    await c.revokeBatch(batchId, hashes[0], proof(hashes[0]), "fraude");
    expect(await c.verifyBatch(batchId, hashes[0], proof(hashes[0]))).to.equal(REVOKED);
    expect(await c.verifyBatch(batchId, hashes[1], proof(hashes[1]))).to.equal(VALID);
  });
  it("rejette motif vide, double révocation et lot en double", async () => {
    await c.issue(h("x"));
    await expect(c.revokeIndividual(h("x"), "")).to.be.revertedWith("Motif obligatoire");
    await c.revokeIndividual(h("x"), "erreur");
    await expect(c.revokeIndividual(h("x"), "erreur")).to.be.revertedWith("Deja revoque");
    await c.issueBatch(batchId, tree.root);
    await expect(c.issueBatch(batchId, tree.root)).to.be.revertedWith("Lot deja emis");
  });
  it("gère un lot d'un seul diplôme (preuve vide)", async () => {
    const t = StandardMerkleTree.of([[h("seul")]], ["bytes32"]);
    await c.issueBatch(batchId, t.root);
    expect(await c.verifyBatch(batchId, h("seul"), [])).to.equal(VALID);
  });
});

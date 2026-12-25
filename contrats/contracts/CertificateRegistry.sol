// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/// @title Registre d'empreintes SHA-256 de diplômes (aucune donnée personnelle)
contract CertificateRegistry is AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    enum Status { UNKNOWN, VALID, REVOKED }

    mapping(bytes32 => bool) private issued;       // diplômes individuels
    mapping(bytes32 => bytes32) public batchRoot;  // batchId => racine de Merkle
    mapping(bytes32 => bool) private revoked;      // empreintes révoquées

    event CertificateIssued(bytes32 indexed diplomaHash, address indexed issuer);
    event BatchIssued(bytes32 indexed batchId, bytes32 merkleRoot, address indexed issuer);
    /// batchId vaut zéro pour une révocation individuelle
    event CertificateRevoked(
        bytes32 indexed diplomaHash,
        bytes32 indexed batchId,
        address indexed revokedBy,
        string reason
    );

    constructor(address admin, address issuer) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ISSUER_ROLE, issuer);
    }

    function issue(bytes32 diplomaHash) external onlyRole(ISSUER_ROLE) {
        require(diplomaHash != bytes32(0), "Empreinte vide");
        require(!issued[diplomaHash], "Diplome deja emis");
        issued[diplomaHash] = true;
        emit CertificateIssued(diplomaHash, msg.sender);
    }

    function issueBatch(bytes32 batchId, bytes32 merkleRoot) external onlyRole(ISSUER_ROLE) {
        require(batchId != bytes32(0) && merkleRoot != bytes32(0), "Lot invalide");
        require(batchRoot[batchId] == bytes32(0), "Lot deja emis");
        batchRoot[batchId] = merkleRoot;
        emit BatchIssued(batchId, merkleRoot, msg.sender);
    }

    function verifyIndividual(bytes32 diplomaHash) external view returns (Status) {
        if (!issued[diplomaHash]) return Status.UNKNOWN;
        return revoked[diplomaHash] ? Status.REVOKED : Status.VALID;
    }

    function verifyBatch(bytes32 batchId, bytes32 diplomaHash, bytes32[] calldata proof)
        external view returns (Status)
    {
        if (!_inBatch(batchId, diplomaHash, proof)) return Status.UNKNOWN;
        return revoked[diplomaHash] ? Status.REVOKED : Status.VALID;
    }

    function revokeIndividual(bytes32 diplomaHash, string calldata reason)
        external onlyRole(ISSUER_ROLE)
    {
        require(issued[diplomaHash], "Diplome inconnu");
        _revoke(diplomaHash, bytes32(0), reason);
    }

    function revokeBatch(
        bytes32 batchId,
        bytes32 diplomaHash,
        bytes32[] calldata proof,
        string calldata reason
    ) external onlyRole(ISSUER_ROLE) {
        require(_inBatch(batchId, diplomaHash, proof), "Preuve invalide");
        _revoke(diplomaHash, batchId, reason);
    }

    function _revoke(bytes32 diplomaHash, bytes32 batchId, string calldata reason) private {
        require(bytes(reason).length > 0, "Motif obligatoire");
        require(!revoked[diplomaHash], "Deja revoque");
        revoked[diplomaHash] = true;
        emit CertificateRevoked(diplomaHash, batchId, msg.sender, reason);
    }

    /// Feuille identique à StandardMerkleTree : double keccak256
    function _inBatch(bytes32 batchId, bytes32 diplomaHash, bytes32[] calldata proof)
        private view returns (bool)
    {
        bytes32 root = batchRoot[batchId];
        if (root == bytes32(0)) return false;
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(diplomaHash))));
        return MerkleProof.verifyCalldata(proof, root, leaf);
    }
}

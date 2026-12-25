# Décisions communes approuvées par A et B

Les choix ci-dessous sont approuvés par A et B. Les adresses de comptes et de contrats sont des valeurs d'exécution à renseigner dès qu'elles seront créées ou déployées; ne pas les inventer.

## Paramètres techniques

| Sujet | Décision approuvée |
|---|---|
| Client | Geth `1.11.6` pour conserver Ethash/PoW et Clique |
| Chain ID et network ID | `42` pour les deux réseaux (`chainId` dans le genesis et `--networkid 42` au démarrage) |
| Nœuds | Université `30303` / RPC `8545`; Ministère `30304` / RPC `8546`; Vérificateur `30305` / RPC `8547` |
| RPC | HTTP lié à `127.0.0.1`; `eth,net,web3` pour l'application, `admin`/`txpool` uniquement pour la maintenance locale; ne jamais exposer le RPC sur le réseau |
| Clique | 3 signataires (les trois comptes de nœud), `period: 5`, `epoch: 30000` |
| Solidity | `evmVersion: "paris"` dans Hardhat pour éviter les opcodes Shanghai |
| Isolation des réseaux | Datadirs et fichiers genesis distincts pour PoW et PoA; ne jamais réinitialiser un datadir existant sans sauvegarde |

Le `networkid` identifie le réseau de communication Geth; le `chainId` protège la signature des transactions. Il est prévu de leur donner ici la même valeur, mais ils restent deux paramètres distincts.

## Interface Solidity approuvée

Le type `bytes32 diplomaHash` contient directement le SHA-256 du PDF (32 octets). Aucune donnée nominative ni aucun PDF ne sont envoyés au contrat.

```solidity
enum Status { UNKNOWN, VALID, REVOKED }

function issue(bytes32 diplomaHash) external;
function issueBatch(bytes32 batchId, bytes32 merkleRoot) external;
function verifyIndividual(bytes32 diplomaHash) external view returns (Status);
function verifyBatch(
    bytes32 batchId,
    bytes32 diplomaHash,
    bytes32[] calldata proof
) external view returns (Status);
function revokeIndividual(bytes32 diplomaHash, string calldata reason) external;
function revokeBatch(
    bytes32 batchId,
    bytes32 diplomaHash,
    bytes32[] calldata proof,
    string calldata reason
) external;
```

- `issue` et `issueBatch` sont réservées au rôle `ISSUER`; un hash individuel déjà émis et un `batchId` déjà utilisé sont rejetés.
- `verifyIndividual` retourne `UNKNOWN` si le hash n'a pas été émis individuellement.
- `verifyBatch` retourne `UNKNOWN` si le lot n'existe pas ou si la preuve est invalide; sinon `VALID` ou `REVOKED`.
- La révocation d'un diplôme d'un lot vérifie sa preuve et enregistre la révocation du hash du diplôme, jamais celle du lot entier.
- Les écritures émettent `CertificateIssued`, `BatchIssued` et `CertificateRevoked`; l'événement de révocation contient le hash, le motif, l'émetteur de la révocation et, pour une révocation par lot, le `batchId`.
- L'ABI compilée par B doit respecter ces signatures, ces événements et ces valeurs de statut.

## Convention Merkle

Utiliser `@openzeppelin/merkle-tree` avec `StandardMerkleTree` et des valeurs de type `bytes32` :

1. `diplomaHash = SHA-256(octets exacts du PDF)`.
2. La feuille est la feuille standard double-hachée de `StandardMerkleTree` pour `["bytes32"]`: `keccak256(keccak256(abi.encode(diplomaHash)))`.
3. Les paires de nœuds internes sont triées avant concaténation/hachage (convention `StandardMerkleTree`).
4. En Solidity, calculer la même feuille puis vérifier avec `MerkleProof.verifyCalldata(proof, root, leaf)`.

Ne pas construire les feuilles avec `keccak256(diplomaHash)` seul : cela ne correspondrait pas à la convention standard double-hachée. Le test d'interopérabilité doit générer un arbre en JavaScript puis vérifier sa preuve dans Hardhat.

## Format du fichier de preuve

```json
{
  "version": 1,
  "batchId": "0x...32 octets...",
  "sha256": "0x...32 octets...",
  "proof": ["0x...32 octets..."],
  "root": "0x...32 octets...",
  "contractAddress": "0x...20 octets...",
  "chainId": 42
}
```

`proof` est la liste ordonnée des frères produite par `tree.getProof([diplomaHash])`. Pour un diplôme émis individuellement, le fichier de preuve Merkle n'est pas requis. Le résultat d'application est l'un de `VALIDE`, `RÉVOQUÉ` ou `INCONNU / PREUVE INVALIDE`; la lecture se fait sur le RPC du nœud Vérificateur, sans signer ni envoyer de transaction.

## Fiche de coordination A ↔ B

Compléter les champs marqués `à renseigner` après création des comptes, puis partager cette fiche avec B. Les adresses Ethereum et les enodes sont publics; les clés privées, keystores et mots de passe ne le sont pas.

Le guide de commandes détaillé pour WSL, avec les six adresses créées, est [commandes-wsl.md](./commandes-wsl.md).

### Paramètres approuvés

- Geth : `1.11.6`, même version sur les trois nœuds d'un réseau.
- `chainId`: `42`; `networkid`: `42`.
- PoW : genesis `genesis-pow.json`, difficulté `0x20000`.
- PoA : genesis `genesis-poa.json`, Clique `period: 5`, `epoch: 30000`, trois signataires.
- Nœuds et ports P2P/RPC : Université `30303` / `8545`; Ministère `30304` / `8546`; Vérificateur `30305` / `8547`.
- RPC HTTP lié à `127.0.0.1`; ne pas publier les API `admin`, `personal` ou le RPC sur Internet.
- Compilation Solidity : `evmVersion: "paris"`.
- Merkle : SHA-256 du PDF comme `bytes32`, feuille `StandardMerkleTree` double-hachée pour `bytes32`, paires triées.

### Informations qu'A transmet à B

| Réseau | Nœud | Adresse publique du compte | Enode après démarrage |
|---|---|---|---|
| PoW | Université | `0xbFddCD20AB5De6925B314a8227A30578B0978525` | `enode://3e4b13ab7a2800aa9cc520481c7746ebfdd8e9a0caf60f8fd6a489eaf970793367f93f9ff6bf1c8739cb5d3dc8b3b84847e7e489b36dfd24e7285d350f4a2f8a@127.0.0.1:30303?discport=0` |
| PoW | Ministère | `0x75E6ca62Cc601e4752023d3F157320763249E90b` | `enode://129c69ee72769a9a04beae05b546fc348eb59e082d29b6828b07a7ac5f9103bf58891eb3dbdd87f8f11878fa41535713510eaecb3d417513822ca496993e7da0@127.0.0.1:30304?discport=0` |
| PoW | Vérificateur | `0x4bbBB17FAFBF968a04612E3B289573Fd504C21fd` | `enode://50a7e6683fb250e0a834f95e3bc8b866c7df9eca9d91a93e3832551b217634ed18eccc1b969675f12972ac6f2ca8993b71b13a58aebdc3c472a45a5e102fb4b4@127.0.0.1:30305?discport=0` |
| PoA | Université | `0xd5Edf61BE4EEB1aF2C2Dd30dEF1A139604bdCC79` | `enode://e46a6c8ecdef9116903ec75824fe1582aaaafd814e13683c82b4c2a9127347d1f0840458eda86766fe17a5bbe4ff2580860bac2f15813ae4bd885c93faf9d74d@127.0.0.1:30303?discport=0` |
| PoA | Ministère | `0xa958070AA4B527b537b4bc62Eda2AA1aa4fa7fa0` | `enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0` |
| PoA | Vérificateur | `0x023658E8f9f35659016a1B5198E4d693ea605e75` | `enode://19ee15c9b60d5876716681e431abd711b9ed26c691157da8117ad3f8d319b0e48c59865992f2529826bdb9a6e68e3e2756a6c66db06dbe69fc1574cf83df9e1b@127.0.0.1:30305?discport=0` |

| Rôle / accès | PoW | PoA |
|---|---|---|
| Compte ADMIN / déployeur (adresse publique) | `0xbFddCD20AB5De6925B314a8227A30578B0978525` | `0xd5Edf61BE4EEB1aF2C2Dd30dEF1A139604bdCC79` |
| Compte Université / ISSUER (adresse publique) | `0xbFddCD20AB5De6925B314a8227A30578B0978525` | `0xd5Edf61BE4EEB1aF2C2Dd30dEF1A139604bdCC79` |
| RPC Vérificateur, vu depuis l'environnement d'exécution | `http://127.0.0.1:8547` | `http://127.0.0.1:8547` |
| Hash d'un bloc commun synchronisé (preuve de réseau) | bloc 1040 : `0xc017e93924476dba7a4db885175a56bd24b757d96bf556df934193ac39e3d3b4` | bloc 65 : `0x6c2b278b6fc9adba76f131df2dde1c5f338a77db40dcd9d716131814615457e7` |

Décision approuvée : le compte Université est aussi le compte déployeur dans chacun des réseaux. Il reçoit donc `DEFAULT_ADMIN_ROLE` au déploiement et `ISSUER`; son adresse est déjà préfinancée comme compte de nœud dans le genesis, aucune allocation supplémentaire n'est nécessaire. B doit s'assurer que le script/contrat de déploiement attribue bien les deux rôles à cette même adresse. Ne jamais transmettre la clé privée de déploiement à travers le dépôt.

Les RPC ci-dessus ne sont accessibles que depuis la machine/WSL qui héberge les nœuds. Si B travaille sur une autre machine, convenir d'un accès privé avant le déploiement; ne pas exposer le RPC publiquement.

### Éléments que B remet à A

- ABI finale compilée de `CertificateRegistry` et version du contrat.
- Adresse du contrat sur PoW et sur PoA, ainsi que les hashes des transactions de déploiement.
- Confirmation des comptes ayant `DEFAULT_ADMIN_ROLE` et `ISSUER` sur chacun des deux réseaux.
- Un fichier JSON de preuve Merkle réel de test, généré avec la convention convenue, et le PDF fictif correspondant.
- Confirmation que l'ABI expose `verifyIndividual` et `verifyBatch` comme fonctions `view`, et les valeurs de retour de `Status` (`UNKNOWN = 0`, `VALID = 1`, `REVOKED = 2`).
- Un exemple des événements émis pour émission individuelle, émission par lot et révocation.

### Règles de partage

- À versionner : genesis avec adresses publiques, adresses de contrats, ABI, hashes de transactions, preuves de synchronisation, mesures et fichiers de preuve fictifs.
- À ne jamais versionner ni transmettre dans un message de groupe : clés privées, keystores, fichiers de mots de passe ou secrets de compte.

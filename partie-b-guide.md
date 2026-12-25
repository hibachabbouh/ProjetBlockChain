# Guide de travail — Personne B

Périmètre : smart contract `CertificateRegistry`, tests unitaires Hardhat, arbres et preuves de Merkle, application de délivrance, scripts de déploiement et mesures de gas. Les décisions communes approuvées sont dans [decisions-communes.md](./decisions-communes.md).

## 1. Smart contract et compilation

Le contrat [CertificateRegistry.sol](./contrats/contracts/CertificateRegistry.sol) utilise OpenZeppelin `AccessControl` et `MerkleProof` :

- `DEFAULT_ADMIN_ROLE` (`ADMIN`) : gestion des autorisations.
- `ISSUER_ROLE` (`ISSUER`) : émission individuelle (`issue`), émission par lot (`issueBatch`) et révocation (`revokeIndividual`, `revokeBatch`).
- Vérification en lecture seule (`view`) : `verifyIndividual` et `verifyBatch`, retournant `Status` (`UNKNOWN = 0`, `VALID = 1`, `REVOKED = 2`).
- Contrainte de compilation : `evmVersion: "paris"` configurée dans [hardhat.config.js](./contrats/hardhat.config.js) (Solidity `0.8.24`) pour éviter l'opcode `PUSH0` incompatible avec Geth `1.11.6`.

```powershell
cd contrats
npx hardhat compile
```

Preuve collectée : [01-hardhat-compile.png](./screenshots/04-contrat-et-application/01-hardhat-compile.png).

## 2. Tests unitaires Hardhat

La suite [CertificateRegistry.test.js](./contrats/test/CertificateRegistry.test.js) exécute **11 tests** sur le réseau local Hardhat (`chainId: 42`), couvrant les 8 cas exigés à l'étape 2 ainsi que les cas limites (révocation d'un seul diplôme d'un lot, rejet d'un motif vide, double révocation, lot en double, lot d'un seul diplôme à preuve vide) et l'interopérabilité `StandardMerkleTree` JS → Solidity :

```powershell
cd contrats
npx hardhat test
```

Preuve collectée : [02-hardhat-tests.png](./screenshots/04-contrat-et-application/02-hardhat-tests.png).

## 3. Génération des diplômes de test et mesures de gas

1. Générer 10 PDF fictifs dans `fixtures/diplomes/` (`diplome-01.pdf` à `diplome-10.pdf`) :

```powershell
cd contrats
node scripts/generer-pdfs.js
```

2. Mesurer le gas consommé (`gasUsed`) pour `N = 1, 10, 50, 100` diplômes en émission individuelle vs émission par lot (racine de Merkle), puis tracer le graphique avec [gas.js](./contrats/scripts/gas.js) et [graphique.py](./contrats/scripts/graphique.py) :

```powershell
npx hardhat run scripts/gas.js
python scripts/graphique.py hardhat
```

Les mesures enregistrées dans [gas-hardhat.csv](./mesures/gas-hardhat.csv) et tracées dans [gas-hardhat.png](./mesures/gas-hardhat.png) :

| Taille du lot `N` | Émission individuelle (gas total) | Émission par lot Merkle (gas) | Facteur de réduction |
|---:|---:|---:|---:|
| 1 | 48 185 | 48 961 | × 0,98 |
| 10 | 481 946 | 48 961 | × 9,84 |
| 50 | 2 409 742 | 48 961 | × 49,22 |
| 100 | 4 819 556 | 48 961 | × 98,44 |

Le coût d'une émission par lot reste constant (`48 961` gas) quelle que soit la taille de la promotion, car seule la racine de Merkle (`bytes32`) est stockée sur la chaîne, alors que l'émission individuelle croît linéairement avec `N`.

Preuves collectées : [03-generation-pdfs.png](./screenshots/04-contrat-et-application/03-generation-pdfs.png), [04-mesures-gas.png](./screenshots/04-contrat-et-application/04-mesures-gas.png) et [gas-hardhat.png](./mesures/gas-hardhat.png).

## 4. Déploiement du contrat

Le script [deploy.js](./contrats/scripts/deploy.js) déploie `CertificateRegistry` en attribuant `DEFAULT_ADMIN_ROLE` et `ISSUER_ROLE` au compte déployeur, vérifie les deux rôles (`ADMIN : true`, `ISSUER : true`) et exporte automatiquement :

- l'ABI dans [abi/CertificateRegistry.json](./abi/CertificateRegistry.json) ;
- les métadonnées de déploiement dans `deployments/<reseau>.json` ;
- la configuration lue par l'application web dans [app-delivrance/public/config.json](./app-delivrance/public/config.json).

En test local isolé (sans Geth), lancer un nœud Hardhat sur le port `8545` puis déployer :

```powershell
# Terminal 1
cd contrats
npx hardhat node

# Terminal 2
cd contrats
npx hardhat run scripts/deploy.js --network localhost
```

Sur les réseaux Geth (un réseau à la fois sur `http://127.0.0.1:8545`, compte Université déverrouillé) :

```powershell
npx hardhat run scripts/deploy.js --network poa
npx hardhat run scripts/deploy.js --network pow
```

Déploiements enregistrés dans le dépôt :

| Réseau | Contrat | Transaction | `chainId` | Preuve |
|---|---|---|---|---|
| `localhost` | `0x5FbDB2315678afecb367f032d93F642f64180aa3` | `0x88f6a5fcdb4fc5fd1531ba3e7ed09b34677e63c41d9f43780a902e948e3f5771` | 42 | [06-deploiement-localhost.png](./screenshots/04-contrat-et-application/06-deploiement-localhost.png) |
| `poa` | [poa.json](./deployments/poa.json) (`0x5FC8d32690cc91D4c39d9d3abcBD16989F875707`) | `0xfcd4a9d34732cc0444b176907b8e6dc0e0f025a1b0e926e850f6e6224af66926` | 42 | [18-deploiement-poa.png](./screenshots/04-contrat-et-application/18-deploiement-poa.png) |
| `pow` | [pow.json](./deployments/pow.json) (`0x0165878A594ca255338adfa4d48449f69242Eb8F`) | `0xfa129e2b0fb0321be67da25a11739e0bf529551e5f7df250b4945ba3bd4f1081` | 42 | [19-deploiement-pow.png](./screenshots/04-contrat-et-application/19-deploiement-pow.png) |

Preuve du nœud local : [05-hardhat-node.png](./screenshots/04-contrat-et-application/05-hardhat-node.png).

## 5. Application de délivrance et convention Merkle

L'application web [app-delivrance](./app-delivrance/) (Vite + `ethers` + `@openzeppelin/merkle-tree`) calcule les empreintes SHA-256 directement dans le navigateur (aucun PDF n'est envoyé sur le réseau) et se connecte au RPC Université (`http://127.0.0.1:8545`) :

```powershell
cd app-delivrance
npm install
npm run dev
```

Ouvrir `http://localhost:5173` ([07-app-delivrance-accueil.png](./screenshots/04-contrat-et-application/07-app-delivrance-accueil.png)).

Lors d'une émission en lot, l'application construit un `StandardMerkleTree` pour `["bytes32"]` (feuilles double-hachées, paires triées), appelle `issueBatch(batchId, root)` et télécharge un fichier `<nom>.preuve.json` par diplôme contenant `version`, `batchId`, `sha256`, `proof`, `root`, `contractAddress` et `chainId`.

## 6. Scénarios de validation (1 à 6)

Les vérifications CLI s'appuient sur [verifier.js](./contrats/scripts/verifier.js) (avec `RPC=http://127.0.0.1:8547` sur le nœud Vérificateur Geth, ou `http://127.0.0.1:8545` en test local `--network localhost`) et [non-autorise.js](./contrats/scripts/non-autorise.js) :

1. **Scénario 1 — Émission individuelle et vérification valide** : sélectionner `diplome-01.pdf` dans `app-delivrance` → **Émettre individuellement** ([08-scenario1-emission-individuelle.png](./screenshots/04-contrat-et-application/08-scenario1-emission-individuelle.png)), puis vérifier :
   ```powershell
   $env:PREUVE=""; $env:PDF="../fixtures/diplomes/diplome-01.pdf"; $env:RPC="http://127.0.0.1:8545"
   npx hardhat run scripts/verifier.js --network localhost
   ```
   Résultat : `VALIDE` ([09-scenario1-verification-valide.png](./screenshots/04-contrat-et-application/09-scenario1-verification-valide.png)).

2. **Scénario 2 — PDF modifié rejeté** : copier `diplome-01.pdf` vers `diplome-01-modifie.pdf`, modifier son contenu et vérifier :
   ```powershell
   Copy-Item ..\fixtures\diplomes\diplome-01.pdf ..\fixtures\diplomes\diplome-01-modifie.pdf
   Add-Content ..\fixtures\diplomes\diplome-01-modifie.pdf "modif"
   $env:PREUVE=""; $env:PDF="../fixtures/diplomes/diplome-01-modifie.pdf"; $env:RPC="http://127.0.0.1:8545"
   npx hardhat run scripts/verifier.js --network localhost
   ```
   Résultat : `INCONNU / PREUVE INVALIDE` ([10-scenario2-pdf-modifie-rejete.png](./screenshots/04-contrat-et-application/10-scenario2-pdf-modifie-rejete.png)).

3. **Scénario 3 — Révocation d'un diplôme** : sélectionner `diplome-01.pdf` dans `app-delivrance`, saisir un motif obligatoire (un motif vide est rejeté : [11-revocation-motif-obligatoire.png](./screenshots/04-contrat-et-application/11-revocation-motif-obligatoire.png)), cliquer **Révoquer** ([12-scenario3-revocation-ui.png](./screenshots/04-contrat-et-application/12-scenario3-revocation-ui.png)), puis relancer `verifier.js` sur `diplome-01.pdf`.
   Résultat : `RÉVOQUÉ` ([13-scenario3-verification-revoque.png](./screenshots/04-contrat-et-application/13-scenario3-verification-revoque.png)).

4. **Scénario 4 — Compte non autorisé refusé** :
   ```powershell
   npx hardhat run scripts/non-autorise.js --network localhost
   ```
   Résultat : `AccessControlUnauthorizedAccount` ([14-scenario4-compte-non-autorise.png](./screenshots/04-contrat-et-application/14-scenario4-compte-non-autorise.png)).

5. **Scénario 5 — Émission en lot (10 diplômes) et vérification Merkle** : sélectionner `diplome-01.pdf` à `diplome-10.pdf` dans `app-delivrance` → **Émettre en lot (Merkle)** ([15-scenario5-emission-lot-merkle.png](./screenshots/04-contrat-et-application/15-scenario5-emission-lot-merkle.png)), puis vérifier `diplome-02.pdf` avec sa preuve :
   ```powershell
   $env:PDF="../fixtures/diplomes/diplome-02.pdf"; $env:PREUVE="$HOME/Downloads/diplome-02.preuve.json"
   npx hardhat run scripts/verifier.js --network localhost
   ```
   Résultat : `VALIDE` ([16-scenario5-verification-lot-valide.png](./screenshots/04-contrat-et-application/16-scenario5-verification-lot-valide.png)).

6. **Scénario 6 — Preuve Merkle incorrecte rejetée** : vérifier `diplome-02.pdf` avec `diplome-03.preuve.json` :
   ```powershell
   $env:PDF="../fixtures/diplomes/diplome-02.pdf"; $env:PREUVE="$HOME/Downloads/diplome-03.preuve.json"
   npx hardhat run scripts/verifier.js --network localhost
   ```
   Résultat : `INCONNU / PREUVE INVALIDE` ([17-scenario6-preuve-merkle-rejetee.png](./screenshots/04-contrat-et-application/17-scenario6-preuve-merkle-rejetee.png)).

## 7. Éléments remis à A

Conformément à [decisions-communes.md](./decisions-communes.md), les artefacts suivants sont versionnés pour l'intégration avec l'application de vérification :

- ABI finale compilée : [abi/CertificateRegistry.json](./abi/CertificateRegistry.json) ;
- Adresses et transactions de déploiement : [deployments/poa.json](./deployments/poa.json) et [deployments/pow.json](./deployments/pow.json) ;
- Jeux de diplômes fictifs dans `fixtures/diplomes/` et preuves JSON générées par l'application de délivrance.

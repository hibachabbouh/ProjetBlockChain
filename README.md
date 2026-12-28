# Registre privé de diplômes

Prototype de laboratoire pour émettre et vérifier des diplômes numériques avec un registre EVM privé. Le projet comprend deux réseaux Geth à trois nœuds (PoW Ethash et PoA Clique), un smart contract de registre, une application de délivrance et une application de vérification.

## Contenu du dépôt

- [`genesis-pow.json`](./genesis-pow.json) et [`genesis-poa.json`](./genesis-poa.json) : configurations genesis des réseaux.
- [`scripts/New-Genesis.ps1`](./scripts/New-Genesis.ps1) : génération de genesis à partir d'adresses publiques.
- [`contrats/`](./contrats/) : contrat Solidity, tests Hardhat, déploiement, génération de PDF de test et mesure du gas.
- [`app-delivrance/`](./app-delivrance/) : émission individuelle ou par lot Merkle et révocation.
- [`app-verification/`](./app-verification/) : vérification en lecture seule du PDF, de la preuve Merkle et du statut de révocation.
- [`abi/`](./abi/) et [`deployments/`](./deployments/) : ABI et adresses des contrats déployés.
- [`mesures/`](./mesures/) : mesures de consensus, CPU et gas.
- [`screenshots/`](./screenshots/) : preuves de synchronisation, résilience et scénarios d'application.
- [`commandes-wsl.md`](./commandes-wsl.md) : commandes détaillées pour préparer et démarrer les réseaux Geth.
- [`decisions-communes.md`](./decisions-communes.md) : paramètres réseau et interface convenus.
- [`partie-a-guide.md`](./partie-a-guide.md) et [`partie-b-guide.md`](./partie-b-guide.md) : guides techniques des deux parties.

## Prérequis

- Windows avec WSL (Ubuntu recommandé) pour les commandes et nœuds Geth documentés.
- Geth `1.11.6` pour prendre en charge Ethash et Clique.
- Node.js et npm compatibles avec Hardhat 2 et Vite 6.
- PowerShell pour le script de génération de genesis.

Les deux réseaux utilisent le même `chainId` (`42`) et les mêmes ports P2P/RPC. **PoW et PoA ne peuvent donc pas tourner simultanément sur cette configuration** : arrêter proprement un réseau avant de lancer l'autre.

Les keystores, mots de passe et bases de données Geth ne sont pas versionnés. Le runbook [`commandes-wsl.md`](./commandes-wsl.md) utilise les comptes locaux déjà créés pour l'environnement de TP. Pour un nouvel environnement, créer ses propres comptes, générer les genesis avec leurs adresses et mettre à jour les configurations de déploiement avant d'exécuter les étapes de démarrage. Ne jamais partager ni committer de clés privées, keystores ou mots de passe.

## Tests et compilation du contrat

Depuis la racine du dépôt :

```powershell
Set-Location .\contrats
npm ci
npx hardhat compile
npx hardhat test
```

La suite vérifie les fonctions d'émission, de vérification et de révocation, les permissions et l'interopérabilité des preuves `StandardMerkleTree`.

Pour créer les PDF fictifs utilisés par les applications :

```powershell
node .\scripts\generer-pdfs.js
```

Les PDF sont des données de test générées localement et sont ignorés par Git. Ne pas utiliser de vrais diplômes ou de données nominatives dans ce prototype.

## Démarrer les réseaux

Suivre [`commandes-wsl.md`](./commandes-wsl.md) pour les commandes complètes de démarrage, de connexion des pairs et de vérification de synchronisation. Le guide distingue les ports, comptes et datadirs PoW et PoA; ne pas réinitialiser un datadir déjà utilisé.

Les RPC sont configurés sur `127.0.0.1` :

| Nœud | Port RPC HTTP | Port P2P |
|---|---:|---:|
| Université | 8545 | 30303 |
| Ministère | 8546 | 30304 |
| Vérificateur | 8547 | 30305 |

Après le démarrage, vérifier sur chaque nœud `admin.peers.length`, `eth.syncing`, `eth.blockNumber` et le hash d'un même bloc. Le nombre de pairs seul ne prouve pas la synchronisation.

## Déployer le contrat

Démarrer un seul réseau Geth et déverrouiller localement le compte Université (déployeur/ISSUER), puis depuis PowerShell :

```powershell
Set-Location .\contrats
npx hardhat run .\scripts\deploy.js --network poa
```

Pour le réseau PoW, remplacer `poa` par `pow`. Les configurations Hardhat ciblent `http://127.0.0.1:8545`; le contrat est déployé sur le nœud Université du réseau actif. Le script met à jour l'ABI et les informations de déploiement dans `abi/`, `deployments/` et la configuration de l'application de délivrance. Les adresses présentes dans le dépôt sont celles des déploiements de l'environnement de TP et ne sont pas réutilisables sur une nouvelle chaîne.

## Lancer les applications

Démarrer le réseau correspondant et déployer le contrat avant d'utiliser l'application de délivrance. Laisser chaque serveur Vite ouvert dans son propre terminal PowerShell.

Application de délivrance (`http://localhost:5173`) :

```powershell
Set-Location .\app-delivrance
npm ci
npm run dev
```

Application de vérification (`http://localhost:5174`) :

```powershell
Set-Location .\app-verification
npm ci
npm run dev
```

La délivrance utilise le RPC Université (`8545`) et la vérification lit le RPC Vérificateur (`8547`). Le PDF est haché dans le navigateur; l'application de vérification n'envoie pas le fichier et ne signe aucune transaction. Sélectionner le même réseau que celui du déploiement et utiliser le JSON de preuve téléchargé pour les diplômes émis par lot.

## Mesures et essais

- Mesures de consensus et de CPU : fichiers CSV et relevés dans [`mesures/`](./mesures/).
- Mesures de gas : [`mesures/gas-hardhat.csv`](./mesures/gas-hardhat.csv) et son graphique.
- Procédures et captures de résilience : [`commandes-wsl.md`](./commandes-wsl.md) et [`screenshots/`](./screenshots/).
- Analyse STRIDE et interprétation préparatoire : [`partie-a-guide.md`](./partie-a-guide.md).

Les résultats sont issus d'un environnement local de TP et ne constituent pas un benchmark de production.

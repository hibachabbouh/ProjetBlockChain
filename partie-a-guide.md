# Guide de travail — Personne A

Périmètre : réseaux Geth PoW/Clique, mesures et résilience, STRIDE, bibliographie et application de vérification. Les décisions communes proposées sont dans [decisions-communes.md](./decisions-communes.md).

## 1. Préparer les trois nœuds

Installer et vérifier Geth `1.11.6`; noter la version exacte (`geth version`) dans le rapport. Créer trois comptes locaux distincts avec `geth account new`, un par nœud. Pour Clique, ces trois adresses sont les signataires. Ne pas committer les fichiers keystore ni leurs mots de passe.

Depuis le dossier du projet, générer chaque genesis en passant les adresses réelles :

```powershell
.\scripts\New-Genesis.ps1 -Consensus PoW -Addresses @(
  "0x<adresse-universite>", "0x<adresse-ministere>", "0x<adresse-verificateur>"
) -OutputPath .\genesis-pow.json

.\scripts\New-Genesis.ps1 -Consensus PoA -Addresses @(
  "0x<adresse-universite>", "0x<adresse-ministere>", "0x<adresse-verificateur>"
) -OutputPath .\genesis-poa.json
```

Le script valide les trois adresses, préfinance les comptes avec de l'ETH de test et, en PoA, construit `extraData` à partir des trois signataires. Chaque réseau doit avoir son propre datadir. Exemple d'initialisation :

```powershell
$nodes = @("universite", "ministere", "verificateur")
foreach ($network in @("pow", "poa")) {
  foreach ($node in $nodes) {
    $datadir = ".\data\$network\$node"
    New-Item -ItemType Directory -Force -Path $datadir | Out-Null
    geth --datadir $datadir init ".\genesis-$network.json"
  }
}
```

Ne pas réutiliser les `enode` du TP : ils identifient des clés de nœud et des ports de l'ancien exercice. Pour une seule machine, garder les RPC sur `127.0.0.1`; exposer le P2P sur les interfaces nécessaires seulement.

## 2. Démarrer les nœuds et les relier

Lancer chaque nœud dans sa propre fenêtre PowerShell, avec le genesis/datadir correspondant. Exemple pour le nœud Université en PoW :

```powershell
geth --datadir .\data\pow\universite --networkid 42 --port 30303 `
  --http --http.addr 127.0.0.1 --http.port 8545 `
  --http.api eth,net,web3,admin,txpool --nodiscover --ipcdisable
```

Adapter `--datadir`, `--port` et `--http.port` selon la table de [decisions-communes.md](./decisions-communes.md). Pour les mesures PoW, démarrer le minage avec un compte de test déverrouillé et `--mine --miner.threads 1 --miner.etherbase <adresse>`. En PoA, démarrer chacun des trois signataires avec `--mine --miner.etherbase <adresse>`; déverrouiller les comptes localement. Ne pas publier l'API `personal` ou le RPC sur `0.0.0.0`.

Dans la console attachée de chaque nœud, relever l'enode avec `admin.nodeInfo.enode`, puis appeler `admin.addPeer("enode://...@127.0.0.1:<port>?discport=0")` pour les deux autres nœuds. Répéter sur les trois nœuds (maillage complet). Remplacer les ports par les ports P2P réels.

Vérification dans chaque console (`geth attach http://127.0.0.1:<port-RPC>`) :

```javascript
admin.peers.map(p => p.network.remoteAddress)
eth.blockNumber
eth.getBlock("latest").hash
```

Archiver une capture par nœud et par configuration. Après synchronisation, comparer le numéro ET le hash du bloc; `admin.peers.length` seul ne prouve pas la synchronisation.

Preuves collectées dans `screenshots/01-synchronisation/` : en PoA, [poa-universite-bloc-65.png](./screenshots/01-synchronisation/poa-universite-bloc-65.png), [poa-ministere-bloc-65.png](./screenshots/01-synchronisation/poa-ministere-bloc-65.png) et [poa-verificateur-bloc-65.png](./screenshots/01-synchronisation/poa-verificateur-bloc-65.png) montrent deux pairs, `eth.syncing == false` et le même hash au bloc 65. En PoW, [pow-universite-bloc-1040.png](./screenshots/01-synchronisation/pow-universite-bloc-1040.png), [pow-ministere-bloc-1040.png](./screenshots/01-synchronisation/pow-ministere-bloc-1040.png) et [pow-verificateur-bloc-1040.png](./screenshots/01-synchronisation/pow-verificateur-bloc-1040.png) montrent deux pairs, `eth.syncing == false` et le même hash au bloc 1040; [pow-genesis-verification.png](./screenshots/01-synchronisation/pow-genesis-verification.png) montre `extraData == "0x"` au genesis et une difficulté de 131072 (`0x20000`). La capture Ministère PoW contient une commande erronée avant la requête valide; la preuve finale du hash y est visible.

Les preuves de résilience sont rangées par scénario dans [02-resilience-poa/](./screenshots/02-resilience-poa/), [03-resilience-pow/01-arret-redemarrage-ministere/](./screenshots/03-resilience-pow/01-arret-redemarrage-ministere/), [03-resilience-pow/02-isolement-ministere/](./screenshots/03-resilience-pow/02-isolement-ministere/) et [03-resilience-pow/03-partition-verificateur/](./screenshots/03-resilience-pow/03-partition-verificateur/).

## 3. Mesures de consensus

Fixer et consigner la machine/OS, Geth, genesis/difficulté, nombre de nœuds, charge de fond et durée d'observation. Répéter au moins 10 fois les délais de confirmation. Utiliser des transferts de test de compte à compte, pas l'émission du contrat; cela isole la mesure du consensus.

Pour chaque transaction, noter l'heure monotone d'envoi, le hash, l'heure où `eth_getTransactionReceipt(hash)` devient non nul et le numéro du bloc du reçu. Le délai est `heure reçu - heure envoi`. Pour les blocs, prendre les timestamps des blocs successifs; rapporter moyenne et écart-type sur les intervalles observés. Distinguer le délai jusqu'au premier bloc contenant la transaction des confirmations supplémentaires.

Tableau de mesures (valeurs observées à compléter au fur et à mesure) :

| Consensus | Geth/genesis | Essais | Intervalle de bloc moyen ± écart-type | Confirmation moyenne ± écart-type | CPU Université | CPU Ministère | CPU Vérificateur |
|---|---|---:|---:|---:|---:|---:|---:|
| PoW | 1.11.6 / difficulté `0x20000` | 10 tx | 1.30 ± 0.57 s (20 intervalles) | 2.041 ± 1.266 s (10 tx; écart-type échantillon) | 101.3 % | 102.1 % | 101.3 % |
| Clique | 1.11.6 / période 5 s | 10 tx | 5.00 ± 0.00 s (20 intervalles) | 5.039 ± 0.134 s (10 tx; écart-type échantillon) | 0.1 % | 0.1 % | 0.1 % |

Les mesures PoW et Clique ont été relevées le 25/12/2026 sur la machine WSL de l'équipe. Les CPU PoW sont les moyennes de 12 échantillons `top` espacés de 5 s, mappés aux processus par PID/datadir (Université 11528, Ministère 11555, Vérificateur 11582); les CPU Clique sont les moyennes de 12 échantillons `top` espacés de 5 s pour les PID associés aux datadirs PoA. `top` rapporte ici le pourcentage par cœur logique. Le CPU PoA très faible est cohérent avec Clique, qui ne réalise pas le calcul intensif de preuve de travail. En PoW, les timestamps des blocs sont en secondes entières et les intervalles varient selon les observations; en Clique, les 20 intervalles observés étaient tous de 5 s, avec la granularité d'une seconde des timestamps. Les écarts-types des délais de confirmation sont des écarts-types échantillon. Les CSV bruts contiennent les hashes, numéros de blocs, statuts et délais; copier `mesures-pow-transactions.csv` et `mesures-poa-transactions.csv` dans `mesures/` du dépôt.

Pour le CPU, relever chaque processus `geth` séparément pendant une fenêtre identique (par exemple 60 s), à intervalles réguliers, et calculer la moyenne. Utiliser les PID pour associer chaque processus au datadir/nœud. Noter si le pourcentage est rapporté à un cœur ou normalisé à tous les cœurs.

## 4. Résilience

Exécuter les essais séparément en PoW et en Clique; conserver pour chaque étape les hashes de tête, numéros de bloc et transactions en attente.

Pour chaque scénario, prendre une mesure de référence sur les nœuds actifs (`eth.blockNumber`, `eth.getBlock("latest").hash`, `eth.syncing`, `admin.peers.length`, `txpool.status`), noter l'heure, puis refaire ces observations pendant et après l'incident. Utiliser les enodes de la configuration en cours dans [decisions-communes.md](./decisions-communes.md), jamais ceux de l'autre réseau.

1. **Arrêt et resynchronisation** : arrête le nœud Ministère par `Ctrl+C` dans sa fenêtre Geth. Sur les deux nœuds restants, relève les têtes et observe si la production continue. Redémarre le Ministère avec sa commande habituelle et le même datadir. Comme `--nodiscover` est utilisé, rétablis ses pairs avec `admin.addPeer`. Attends `eth.syncing == false`, puis compare le hash d'un numéro de bloc commun sur les trois nœuds.
2. **Déconnexion temporaire** : depuis une console attachée, appelle `admin.removePeer("<enode-du-pair>")`. Vérifie que le lien a disparu et que les autres liens fonctionnent. Reconnecte avec `admin.addPeer("<enode-du-pair>")`, puis relève l'état des pairs et des têtes.
3. **Partition réseau** : prépare une séparation 2+1 (`Université` + `Ministère` contre `Vérificateur`). Supprime les liens P2P entre le Vérificateur et chacun des deux autres nœuds avec `admin.removePeer`; conserve le lien Université–Ministère. Vérifie que les pairs sont respectivement 1, 1 et 0. Observe `txpool.status` et les têtes de chaîne de chaque côté pendant la partition, puis reconnecte les pairs avec `admin.addPeer`. Attends la synchronisation et consigne les transactions en attente ou incluses ainsi que les éventuelles réorganisations. Une transaction de test peut être envoyée pendant la partition pour observer son sort; note son hash si tu le fais.
4. **Signataire Clique** : seulement en PoA, arrête le signataire Ministère et observe si les deux signataires restants continuent à produire des blocs. Redémarre le Ministère, rétablis ses pairs et vérifie sa resynchronisation. L'essai supplémentaire avec un seul signataire restant n'est pas requis par l'énoncé.

Réalise les scénarios séparément pour PoW et PoA, restaure le maillage complet après chaque essai, et conserve des captures ainsi qu'un tableau « avant / pendant / après ». Ne présente pas une réorganisation comme observée si les numéros et hashes recueillis ne l'établissent pas.

Faire ces essais uniquement sur ces réseaux de TP jetables. Ne pas tuer un processus par son nom; arrêter le PID du nœud visé et conserver ses fichiers de données.

## 5. Application de vérification

L'application charge l'ABI et l'adresse de contrat remises par B, lit le PDF côté client et calcule son SHA-256 sans l'envoyer à un serveur. Pour un diplôme individuel, appeler `verifyIndividual(hash)`; pour un lot, lire le JSON, vérifier que son `chainId` et son `contractAddress` correspondent à la configuration puis appeler `verifyBatch(batchId, hash, proof)` sur le RPC Vérificateur. Afficher clairement `VALIDE`, `RÉVOQUÉ` ou `INCONNU / PREUVE INVALIDE`. Aucun compte ni transaction n'est requis pour ces appels `view`.

À tester avec le PDF original, un PDF modifié d'un octet, un diplôme révoqué, une preuve valide, une preuve modifiée et un JSON de mauvais chain ID/adresse.

## 6. STRIDE — premières lignes à compléter avec les protections effectivement codées

| Menace | STRIDE | Conséquence | Protection à vérifier dans le prototype | Amélioration |
|---|---|---|---|---|
| Faux diplôme / PDF modifié | Tampering, Spoofing | Fausse validation ou rejet d'un document altéré | SHA-256 recalculé sur les octets du PDF; preuve liée au hash; test de modification | Protéger le poste d'émission et publier des instructions de vérification indépendantes |
| Vol de clé ISSUER | Spoofing, Elevation of Privilege | Émission/révocation frauduleuse | `AccessControl`; clé séparée; accès local au keystore | HSM/multisignature, rotation et révocation rapide du rôle |
| Révocation non autorisée | Tampering, Elevation of Privilege | Diplôme valide marqué révoqué | Contrôle `ISSUER`, événement traçable, motif obligatoire | Gouvernance à plusieurs personnes et alertes sur événements |
| Indisponibilité d'un nœud | Denial of Service | Lectures ou consensus indisponibles | Trois nœuds et lecture sur le nœud vérificateur | Supervision, sauvegardes et procédure de redémarrage |
| Désynchronisation / partition | Tampering, Denial of Service | Résultats temporaires divergents | Comparaison du numéro/hash de tête; pairs explicites | Vérifier la fraîcheur de la tête et signaler un nœud en retard |
| RPC accessible / accès non autorisé | Information Disclosure, Elevation of Privilege | Fuite de métadonnées ou contrôle du nœud | RPC lié à `127.0.0.1`, API minimale, pare-feu | Authentification/proxy si multi-hôte; ne jamais exposer `admin`/`personal` |
| Négation d'une opération | Repudiation | Contestation d'une émission/révocation | Événements et transaction enregistrés sur chaîne | Exporter les reçus et conserver un journal d'exploitation horodaté |

Ne décrire comme protection « existante » que ce qui est effectivement implémenté et vérifié; distinguer les mesures proposées des contrôles déjà présents.

## 7. Bibliographie de départ

Trois références scientifiques vérifiées pour lancer la note de 2 à 3 pages :

1. M. Turkanović, M. Hölbl, K. Košić, M. Heričko et A. Kamišalić, “EduCTX: A Blockchain-Based Higher Education Credit Platform,” *IEEE Access*, vol. 6, pp. 5112–5127, 2018. [DOI: 10.1109/ACCESS.2018.2789929](https://doi.org/10.1109/ACCESS.2018.2789929). Étudier l'architecture et la gestion des crédits académiques.
2. M. Sharples et J. Domingue, “The Blockchain and Kudos: A Distributed System for Educational Record, Reputation and Reward,” *Lecture Notes in Computer Science*, pp. 490–496, 2016. [DOI: 10.1007/978-3-319-45153-4_48](https://doi.org/10.1007/978-3-319-45153-4_48). Comparer l'idée d'un registre éducatif distribué et ses limites.
3. A. Grech, I. Sood et L. Ariño, “Blockchain, Self-Sovereign Identity and Digital Credentials: Promise Versus Praxis in Education,” *Frontiers in Blockchain*, vol. 4, 2021. [DOI: 10.3389/fbloc.2021.616779](https://doi.org/10.3389/fbloc.2021.616779). Utiliser l'analyse critique des identités, de la gouvernance et de l'interopérabilité.

À compléter par les spécifications primaires des projets cités dans l'énoncé : [Blockcerts](https://www.blockcerts.org/) et [European Blockchain Services Infrastructure (EBSI)](https://ec.europa.eu/digital-building-blocks/sites/display/EBSI/Home). Lire les sources avant de rédiger et distinguer clairement les articles évalués par les pairs des documentations de projet.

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

Les mesures ont été réalisées avec trois nœuds sur un même hôte WSL, en démarrant un seul réseau à la fois. Dix transferts de test compte-à-compte ont été effectués par configuration; le délai va de l'envoi à l'obtention du reçu non nul. Les intervalles de blocs sont calculés sur 20 intervalles observés. Le CPU a été échantillonné 12 fois à 5 s d'intervalle pour chaque processus Geth.

Tableau des mesures observées :

| Consensus | Geth/genesis | Essais | Intervalle de bloc moyen ± écart-type | Confirmation moyenne ± écart-type | CPU Université (% d'un cœur logique) | CPU Ministère (% d'un cœur logique) | CPU Vérificateur (% d'un cœur logique) |
|---|---|---:|---:|---:|---:|---:|---:|
| PoW | 1.11.6 / difficulté `0x20000` | 10 tx | 1.30 ± 0.57 s (20 intervalles) | 2.041 ± 1.266 s (10 tx; écart-type échantillon) | 101.3 % | 102.1 % | 101.3 % |
| Clique | 1.11.6 / période 5 s | 10 tx | 5.00 ± 0.00 s (20 intervalles) | 5.039 ± 0.134 s (10 tx; écart-type échantillon) | 0.1 % | 0.1 % | 0.1 % |

Les mesures PoW et Clique ont été relevées le 25/12/2026 sous WSL/Linux sur l'hôte équipé d'un Intel Core i5-11400H (6 cœurs, 12 processeurs logiques). Geth était en version 1.11.6. Les CPU PoW sont les moyennes de 12 échantillons `top` espacés de 5 s, mappés aux processus par PID/datadir (Université 11528, Ministère 11555, Vérificateur 11582); les CPU Clique sont les moyennes de 12 échantillons espacés de 5 s pour les PID associés aux datadirs PoA. `top` rapporte ici le pourcentage par cœur logique : environ 100 % correspond donc à l'occupation d'un cœur, et non à celle de toute la machine. Les écarts-types des délais de confirmation sont des écarts-types échantillon. Les CSV bruts contiennent les hashes, numéros de blocs, statuts et délais dans `mesures/`.

### Interprétation préparatoire des résultats

Dans cette configuration et pour cette charge de dix transactions, PoW présente un intervalle de bloc moyen plus court (1,30 s) et un délai moyen de confirmation plus faible (2,041 s) que Clique (5,00 s et 5,039 s). Cette rapidité s'accompagne d'une variabilité plus importante : l'écart-type des confirmations PoW atteint 1,266 s, contre 0,134 s pour Clique. Les intervalles Clique observés sont tous égaux à la période configurée de 5 s; le délai de confirmation est donc proche d'un intervalle de bloc. Les timestamps de blocs étant enregistrés à la seconde, ces chiffres décrivent cette observation expérimentale et ne préjugent pas d'une précision temporelle inférieure à une seconde.

La différence de CPU est nette dans cet essai : chacun des processus PoW consomme environ un cœur logique, tandis que l'utilisation mesurée des processus Clique est proche de 0,1 %. Elle est cohérente avec le minage Ethash actif en PoW et l'absence de calcul de preuve de travail en Clique. Ces mesures ne constituent toutefois pas une comparaison à débit égal ni un benchmark de production : elles proviennent d'un seul hôte WSL, d'un faible nombre de transactions et d'une fenêtre d'observation limitée. Elles ne permettent pas à elles seules de conclure sur la capacité maximale, la latence sous forte charge ou la consommation énergétique totale.

Les CSV de confirmation donnent une moyenne de 2,041 s en PoW et de 5,039 s en Clique pour dix transactions par configuration; les dix reçus de chaque série ont le statut de succès. Les mesures de synchronisation montrent par ailleurs un maillage de trois nœuds avec deux pairs par nœud, `eth.syncing == false` et un hash commun au bloc 1040 en PoW et au bloc 65 en PoA. Il s'agit d'une preuve de synchronisation à ces points d'observation, et non d'une garantie de disponibilité ou de finalité dans toutes les conditions.

## 4. Résilience

Exécuter les essais séparément en PoW et en Clique; conserver pour chaque étape les hashes de tête, numéros de bloc et transactions en attente.

Pour chaque scénario, prendre une mesure de référence sur les nœuds actifs (`eth.blockNumber`, `eth.getBlock("latest").hash`, `eth.syncing`, `admin.peers.length`, `txpool.status`), noter l'heure, puis refaire ces observations pendant et après l'incident. Utiliser les enodes de la configuration en cours dans [decisions-communes.md](./decisions-communes.md), jamais ceux de l'autre réseau.

1. **Arrêt et resynchronisation** : arrête le nœud Ministère par `Ctrl+C` dans sa fenêtre Geth. Sur les deux nœuds restants, relève les têtes et observe si la production continue. Redémarre le Ministère avec sa commande habituelle et le même datadir. Comme `--nodiscover` est utilisé, rétablis ses pairs avec `admin.addPeer`. Attends `eth.syncing == false`, puis compare le hash d'un numéro de bloc commun sur les trois nœuds.
2. **Déconnexion temporaire** : depuis une console attachée, appelle `admin.removePeer("<enode-du-pair>")`. Vérifie que le lien a disparu et que les autres liens fonctionnent. Reconnecte avec `admin.addPeer("<enode-du-pair>")`, puis relève l'état des pairs et des têtes.
3. **Partition réseau** : prépare une séparation 2+1 (`Université` + `Ministère` contre `Vérificateur`). Supprime les liens P2P entre le Vérificateur et chacun des deux autres nœuds avec `admin.removePeer`; conserve le lien Université–Ministère. Vérifie que les pairs sont respectivement 1, 1 et 0. Observe `txpool.status` et les têtes de chaîne de chaque côté pendant la partition, puis reconnecte les pairs avec `admin.addPeer`. Attends la synchronisation et consigne les transactions en attente ou incluses ainsi que les éventuelles réorganisations. Une transaction de test peut être envoyée pendant la partition pour observer son sort; note son hash si tu le fais.
4. **Signataire Clique** : seulement en PoA, arrête le signataire Ministère et observe si les deux signataires restants continuent à produire des blocs. Redémarre le Ministère, rétablis ses pairs et vérifie sa resynchronisation. L'essai supplémentaire avec un seul signataire restant n'est pas requis par l'énoncé.

Réalise les scénarios séparément pour PoW et PoA, restaure le maillage complet après chaque essai, et conserve des captures ainsi qu'un tableau « avant / pendant / après ». Ne présente pas une réorganisation comme observée si les numéros et hashes recueillis ne l'établissent pas.

Faire ces essais uniquement sur ces réseaux de TP jetables. Ne pas tuer un processus par son nom; arrêter le PID du nœud visé et conserver ses fichiers de données.

### Limites à rapporter

Les essais d'arrêt/redémarrage et de reconnexion ont été réalisés dans l'environnement de TP; les captures correspondantes sont rangées dans les dossiers PoW et PoA ci-dessus. Pour le PoA, après restauration du maillage, les trois nœuds ont retrouvé deux pairs, `eth.syncing == false` et un hash commun au bloc 786. Les relevés `txpool.status` n'ayant pas été collectés systématiquement pendant chaque partition, les données ne permettent pas de conclure sur le sort de transactions en attente pour chaque essai. De même, ne revendiquer une réorganisation que si les hashes et hauteurs observés avant et après la démontrent. Les conclusions portent sur des expériences locales contrôlées, pas sur une garantie de tolérance à toute panne.

## 5. Application de vérification

L'application est dans [app-verification/](./app-verification/). Elle charge l'ABI et les adresses de [abi/](./abi/) et [deployments/](./deployments/), lit le PDF côté client et calcule son SHA-256 sans l'envoyer à un serveur. Pour un diplôme individuel, elle appelle `verifyIndividual(hash)`; pour un lot, elle contrôle le `chainId`, l'adresse du contrat, l'empreinte du PDF et la racine enregistrée avant d'appeler `verifyBatch(batchId, hash, proof)` sur le RPC Vérificateur. Elle affiche `VALIDE`, `RÉVOQUÉ` ou `INCONNU / PREUVE INVALIDE`. Aucun compte ni transaction n'est requis pour ces appels `view`.

Depuis PowerShell, démarrer l'interface avec :

```powershell
cd app-verification
npm ci
npm run dev
```

Ouvrir `http://localhost:5174`, sélectionner le réseau actif, le PDF et, pour un diplôme émis par lot, son fichier `.preuve.json`. Le serveur Vite relaie les requêtes de lecture vers le RPC Vérificateur `http://127.0.0.1:8547`; les nœuds et le contrat correspondant doivent être actifs. Le code du contrat est contrôlé avant la vérification pour éviter d'accepter une adresse non déployée.

Scénarios vérifiés : PDF original avec preuve valide sur PoW et PoA, PDF modifié rejeté, diplôme révoqué, preuve associée à une autre adresse de contrat rejetée, JSON avec un `chainId` incorrect rejeté et preuve Merkle altérée rejetée.

Preuve de vérification réussie sur le réseau PoW : [20-app-verification-pow-valide.png](./screenshots/04-contrat-et-application/20-app-verification-pow-valide.png). Le PDF original et sa preuve Merkle donnent `VALIDE`; un PDF modifié avec la même preuve donne `INCONNU / PREUVE INVALIDE`.

Preuve de vérification réussie sur le réseau PoA : [21-app-verification-poa-valide.png](./screenshots/04-contrat-et-application/21-app-verification-poa-valide.png).

Sur PoA, la révocation du lot est confirmée dans [22-app-delivrance-poa-revocation-confirmee.png](./screenshots/04-contrat-et-application/22-app-delivrance-poa-revocation-confirmee.png), puis la vérification affiche `RÉVOQUÉ` dans [23-app-verification-poa-revoque.png](./screenshots/04-contrat-et-application/23-app-verification-poa-revoque.png). Le PDF modifié avec la preuve originale est rejeté dans [24-app-verification-poa-pdf-modifie-invalide.png](./screenshots/04-contrat-et-application/24-app-verification-poa-pdf-modifie-invalide.png).

Le cas d'une preuve associée à une autre adresse de contrat est rejeté sur PoW dans [25-app-verification-preuve-mauvaise-adresse.png](./screenshots/04-contrat-et-application/25-app-verification-preuve-mauvaise-adresse.png).

Le JSON avec un `chainId` incorrect est rejeté sur PoW dans [26-app-verification-chainid-invalide.png](./screenshots/04-contrat-et-application/26-app-verification-chainid-invalide.png).

Une preuve Merkle altérée est rejetée sur PoA dans [27-app-verification-preuve-merkle-alteree-invalide.png](./screenshots/04-contrat-et-application/27-app-verification-preuve-merkle-alteree-invalide.png).

## 6. Analyse STRIDE — version préparatoire

STRIDE classe les menaces en usurpation d'identité (Spoofing), altération (Tampering), répudiation (Repudiation), divulgation d'information (Information Disclosure), déni de service (Denial of Service) et élévation de privilèges (Elevation of Privilege). La démarche consiste à décrire l'architecture et ses frontières de confiance, identifier les menaces, proposer des mesures puis vérifier celles qui sont effectivement présentes [6].

| Menace et catégorie STRIDE | Conséquence | Contrôles présents dans le prototype et éléments vérifiés | Limites et améliorations envisageables |
|---|---|---|---|
| Faux émetteur ou faux diplôme — Spoofing, Tampering | Un document frauduleux est accepté comme diplôme authentique. | Le contrat réserve l'émission au rôle `ISSUER`; il enregistre l'empreinte SHA-256 ou la racine Merkle. L'application recalcule l'empreinte du PDF et les tests couvrent les statuts valide/inconnu. | Le registre prouve l'intégrité et l'émission par une adresse autorisée, pas l'accréditation réelle de l'établissement ni la qualité académique du diplôme. Ajouter une gouvernance d'émetteurs vérifiés et, dans un système réel, des justificatifs d'identité/signatures reconnus. |
| Modification du PDF ou de la preuve — Tampering | Une copie altérée pourrait être acceptée, ou un diplôme légitime rejeté. | Le hash est recalculé côté navigateur; le JSON est lié au hash, au lot, à la racine, au `chainId` et à l'adresse de contrat. Les tests documentés rejettent un PDF modifié, une preuve Merkle altérée et des métadonnées de preuve incorrectes. | La blockchain ne restaure pas le fichier perdu et n'empêche pas un émetteur autorisé de publier un faux diplôme. Prévoir des sauvegardes, une procédure de correction/révocation et des vérifications indépendantes. |
| Compromission de la clé `ISSUER` ou usage abusif des rôles — Spoofing, Elevation of Privilege | Émission ou révocation frauduleuse; l'administrateur peut aussi gérer les rôles. | `AccessControl` protège `issue`, `issueBatch` et les fonctions de révocation avec `onlyRole(ISSUER_ROLE)`; un test Hardhat vérifie le rejet d'un compte non autorisé. Les émissions/révocations produisent des événements. | Le déploiement attribue ici les rôles ADMIN et ISSUER au même compte Université. Le keystore est local et la chaîne ne prouve pas l'identité civile de son détenteur. Séparer les rôles, utiliser multisignature/HSM, contrôler la récupération/rotation des clés et alerter sur les changements de rôles. |
| Divulgation de données ou RPC trop permissif — Information Disclosure, Elevation of Privilege | Exposition de documents, métadonnées ou fonctions d'administration; un appelant malveillant peut tenter des opérations privilégiées. | Le PDF est haché localement et n'est pas téléversé par le vérificateur; le registre conserve des empreintes/racines plutôt que les PDF ou les noms. Les RPC sont liés à `127.0.0.1`; l'application de vérification ne signe ni n'envoie de transaction. | Un hash de document connu peut être recalculé et relié à ce document; un hash n'est ni chiffrement ni anonymisation garantie. Le motif de révocation est aussi inscrit dans un événement, donc ne doit pas contenir de donnée personnelle. Un processus local peut accéder aux RPC de maintenance. Réduire les API activées, garder `admin`/`personal` hors RPC applicatif, filtrer par pare-feu/proxy et ne pas publier de données identifiantes. |
| Arrêt d'un nœud, du RPC Vérificateur ou du service web — Denial of Service | Émission/vérification temporairement indisponible; l'application peut perdre son unique accès RPC. | Le réseau comporte trois nœuds; les essais locaux couvrent l'arrêt/redémarrage et la resynchronisation. Le PoA a retrouvé son maillage et un hash commun après restauration. | Trois nœuds ne garantissent pas la disponibilité du poste d'émission ni de l'endpoint RPC utilisé par l'interface. Ajouter supervision, sauvegardes, procédures d'exploitation et endpoint de secours avec contrôle de santé. |
| Partition ou lecture d'une chaîne en retard — Tampering, Denial of Service | Des vues temporaires divergentes ou une décision fondée sur un état obsolète. | L'application sélectionne un déploiement, compare `chainId` et adresse, vérifie la présence du code à cette adresse et contrôle la racine du lot avant la preuve. Le réseau est observé avec les hauteurs, hashes et états de synchronisation. | Les deux réseaux utilisent le même `chainId`; l'adresse choisie aide à les distinguer mais la lecture dépend encore d'un RPC. Ajouter l'identification par genesis/déploiement, contrôle de fraîcheur et comparaison de plusieurs nœuds. Les mesures `txpool.status` incomplètes ne permettent pas de conclure sur les transactions en attente ou une réorganisation pendant chaque partition. |
| Contestation d'une émission ou révocation — Repudiation | Un acteur nie avoir effectué une opération ou conteste son motif. | Les événements et transactions inscrivent l'adresse de l'émetteur/de l'auteur de révocation; la révocation exige un motif non vide. | Une adresse blockchain n'identifie pas à elle seule une personne; les événements ne remplacent pas une politique d'audit. Archiver reçus, blocs, preuves d'autorisation et journaux opérationnels horodatés. |

Cette matrice décrit un prototype de laboratoire : ne pas présenter les améliorations proposées comme déjà déployées. La présence d'un hash ou d'une preuve garantit une comparaison d'intégrité dans le périmètre implémenté, pas la légitimité institutionnelle du contenu.

## 7. Note bibliographique préparatoire

La vérification de diplômes répond à un problème de confiance et de coût : un tiers doit pouvoir confirmer qu'un document vient d'un émetteur autorisé, n'a pas été modifié et reste valide, sans demander à chaque fois une recherche manuelle auprès de l'établissement. La blockchain peut fournir un registre partagé et résistant aux modifications après consensus; elle ne décide cependant pas si l'émetteur est légitime ni si le contenu du diplôme est vrai. La qualité du processus d'identification, l'autorisation d'émettre, la gestion des clés et la révocation restent donc centrales.

Blockcerts se présente comme un standard ouvert et un écosystème de bibliothèques, outils et portefeuilles pour émettre et vérifier des attestations sur blockchain. Son guide insiste sur une approche centrée sur le détenteur du justificatif et sur la vérification indépendante; les composants ouverts visent à éviter qu'un portail unique soit l'unique moyen de prouver un diplôme [4]. Cette approche favorise le partage et la vérification hors du système d'origine, mais suppose que les vérificateurs reconnaissent le format et sachent établir la confiance dans l'émetteur. L'existence d'un ancrage sur une blockchain ne suffit donc pas à garantir l'interopérabilité ni l'acceptation académique.

EBSI s'inscrit dans une logique institutionnelle européenne : une couche de confiance partagée, des chaînes de confiance d'émetteurs et des services de vérification de justificatifs, notamment dans l'éducation [5]. Le rôle des règles communes et de l'écosystème d'acteurs y est aussi important que l'infrastructure technique. La comparaison avec Blockcerts est utile, mais les deux ne sont pas des produits équivalents : Blockcerts est présenté comme un standard et un ensemble d'outils ouverts, tandis qu'EBSI est une infrastructure de confiance portée au niveau européen. Dans les deux cas, l'identification des émetteurs, les formats échangés et les processus de révocation doivent accompagner la couche blockchain.

Les travaux scientifiques offrent des angles complémentaires. Turkanović et ses coauteurs décrivent EduCTX comme une plateforme blockchain de crédits d'enseignement supérieur [1]. Elle constitue un précédent pertinent pour examiner la représentation et la vérification d'acquis entre établissements. Son objet reste toutefois distinct de notre cas : des crédits académiques ne sont pas à eux seuls un diplôme PDF, et leur enregistrement ne résout pas automatiquement les questions de reconnaissance, d'autorité de l'émetteur ou de protection des données.

Sharples et Domingue présentent Kudos comme un système distribué pour les dossiers éducatifs, la réputation et la reconnaissance [2]. Ce travail élargit la réflexion au-delà de la seule empreinte documentaire : des systèmes éducatifs décentralisés peuvent viser le suivi d'expériences et de compétences dans la durée. Il invite à considérer qui contrôle les données et comment celles-ci sont réutilisées. Comme toute proposition d'architecture, il faut néanmoins distinguer le modèle étudié de preuves de déploiement à grande échelle et d'interopérabilité effectivement obtenues.

Grech, Sood et Ariño apportent un contrepoint critique à l'enthousiasme technologique [3]. Leur article de perspective examine l'identité auto-souveraine et les justificatifs numériques dans l'éducation et relève l'écart possible entre les promesses et les réalisations des pilotes. Les enjeux qu'ils mettent en avant — gouvernance, choix des plateformes, interopérabilité, standards et confiance dans l'infrastructure — sont directement pertinents pour un registre de diplômes. Leur analyse conduit à évaluer non seulement l'intégrité cryptographique, mais aussi l'expérience du titulaire, l'autorité de l'émetteur, la possibilité de changer d'infrastructure et la gestion de la durée de vie des justificatifs.

Pour notre prototype, cette littérature conduit à une conclusion mesurée. Le contrat EVM privé conserve des empreintes SHA-256 ou des racines Merkle; les rôles limitent l'émission/révocation et une interface locale vérifie un PDF contre un RPC. Les essais démontrent l'intégrité, l'appartenance à un lot et l'état de révocation dans les réseaux de TP. Le prototype n'implémente toutefois pas à lui seul le format Blockcerts, un justificatif W3C interopérable, une identité auto-souveraine ou un registre européen d'émetteurs. Les hachages déterministes peuvent aussi être comparés à des documents connus, et la confiance dans le compte `ISSUER` demeure indispensable. Le résultat est une démonstration de faisabilité technique, pas une solution prête pour une production institutionnelle. Cette synthèse est une base de travail à harmoniser avec la partie B dans le rapport final.

### Références

1. M. Turkanović, M. Hölbl, K. Košič, M. Heričko et A. Kamišalić, « EduCTX: A Blockchain-Based Higher Education Credit Platform », *IEEE Access*, vol. 6, p. 5112–5127, 2018. [https://doi.org/10.1109/ACCESS.2018.2789929](https://doi.org/10.1109/ACCESS.2018.2789929).
2. M. Sharples et J. Domingue, « The Blockchain and Kudos: A Distributed System for Educational Record, Reputation and Reward », dans *Adaptive and Adaptable Learning*, EC-TEL 2016, *Lecture Notes in Computer Science*, p. 490–496, Springer, 2016. [https://doi.org/10.1007/978-3-319-45153-4_48](https://doi.org/10.1007/978-3-319-45153-4_48).
3. A. Grech, I. Sood et L. Ariño, « Blockchain, Self-Sovereign Identity and Digital Credentials: Promise Versus Praxis in Education », *Frontiers in Blockchain*, vol. 4, 2021. [https://doi.org/10.3389/fbloc.2021.616779](https://doi.org/10.3389/fbloc.2021.616779).
4. Blockcerts, « Introduction — Blockcerts Guide », documentation officielle, [https://www.blockcerts.org/guide/](https://www.blockcerts.org/guide/), consultée le 26 décembre 2026.
5. European Blockchain Services Infrastructure (EBSI), « European trust infrastructure for building verifiable digital services », documentation officielle, [https://ec.europa.eu/digital-building-blocks/sites/display/EBSI/Home](https://ec.europa.eu/digital-building-blocks/sites/display/EBSI/Home), consultée le 26 décembre 2026.
6. Microsoft, « Microsoft threat modeling tools — SecureDesignStudio and Threat Modeling Tool », Microsoft Learn, mise à jour le 24 novembre 2026, [https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool](https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool), consultée le 26 décembre 2026.

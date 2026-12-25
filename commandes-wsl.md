# Commandes du projet — WSL

Cette procédure utilise les six comptes déjà créés. **Ne relance pas `account new`** : les adresses doivent correspondre aux keystores existants sous `~/diplomes/data`.

Les mots de passe et keystores restent dans WSL et ne doivent jamais être copiés dans le dépôt.

## 1. Sélectionner Geth 1.11.6

Dans chaque nouveau terminal WSL :

```bash
export GETH="$HOME/.local/geth-1.11.6/geth"
export ROOT="$HOME/diplomes"
export PROJECT="/mnt/c/Users/Leith/Desktop/INSAT/GL5/blockchain/Projet blockchain"
"$GETH" version
```

Vérifier que la version affichée est `1.11.6`. Garder les bases de données Geth sous `$HOME`, et non dans `/mnt/c`.

## 2. Adresses déjà créées

| Réseau | Nœud | Adresse |
|---|---|---|
| PoW | Université | `0xbFddCD20AB5De6925B314a8227A30578B0978525` |
| PoW | Ministère | `0x75E6ca62Cc601e4752023d3F157320763249E90b` |
| PoW | Vérificateur | `0x4bbBB17FAFBF968a04612E3B289573Fd504C21fd` |
| PoA | Université | `0xd5Edf61BE4EEB1aF2C2Dd30dEF1A139604bdCC79` |
| PoA | Ministère | `0xa958070AA4B527b537b4bc62Eda2AA1aa4fa7fa0` |
| PoA | Vérificateur | `0x023658E8f9f35659016a1B5198E4d693ea605e75` |

Le compte Université est également le déployeur et recevra `DEFAULT_ADMIN_ROLE` et `ISSUER` sur son réseau.

## 3. Vérifier les fichiers de mots de passe locaux

Les commandes de démarrage lisent un fichier de mot de passe par compte :

```bash
mkdir -p "$ROOT/secrets"
chmod 700 "$ROOT/secrets"

for network in pow poa; do
  for node in universite ministere verificateur; do
    file="$ROOT/secrets/$network-$node.txt"
    if [ ! -s "$file" ]; then
      read -r -s -p "Mot de passe déjà choisi pour $network/$node : " PASSWORD
      printf '\n'
      printf '%s\n' "$PASSWORD" > "$file"
      unset PASSWORD
    fi
    chmod 600 "$file"
  done
done
```

Les mots de passe saisis ici doivent être ceux utilisés lors de la création des comptes. Si un déverrouillage échoue, corriger le fichier local correspondant; ne pas créer de nouveaux comptes pour contourner l'erreur.

## 4. Générer les genesis

Dans **Windows PowerShell** :

```powershell
Set-Location 'C:\Users\Leith\Desktop\INSAT\GL5\blockchain\Projet blockchain'

.\scripts\New-Genesis.ps1 -Consensus PoW -Addresses @(
  '0xbFddCD20AB5De6925B314a8227A30578B0978525',
  '0x75E6ca62Cc601e4752023d3F157320763249E90b',
  '0x4bbBB17FAFBF968a04612E3B289573Fd504C21fd'
) -OutputPath .\genesis-pow.json

.\scripts\New-Genesis.ps1 -Consensus PoA -Addresses @(
  '0xd5Edf61BE4EEB1aF2C2Dd30dEF1A139604bdCC79',
  '0xa958070AA4B527b537b4bc62Eda2AA1aa4fa7fa0',
  '0x023658E8f9f35659016a1B5198E4d693ea605e75'
) -OutputPath .\genesis-poa.json
```

Le compte ADMIN/déployeur est le compte Université, déjà inclus et préfinancé dans chaque genesis.

## 5. Copier les genesis dans WSL et initialiser les six datadirs

Dans WSL :

```bash
cp "$PROJECT/genesis-pow.json" "$ROOT/"
cp "$PROJECT/genesis-poa.json" "$ROOT/"

for network in pow poa; do
  for node in universite ministere verificateur; do
    "$GETH" --datadir "$ROOT/data/$network/$node" \
      init "$ROOT/genesis-$network.json" || exit 1
  done
done
```

Si un datadir a déjà été initialisé avec un autre genesis, ne le réinitialiser pas par-dessus. Pour une chaîne de TP incorrecte, conserver une sauvegarde avant de recréer uniquement ce datadir.

## 6. Démarrer le réseau PoW

Ouvrir trois terminaux WSL. Dans **chacun**, exécuter les quatre variables suivantes avant le démarrage :

```bash
export GETH="$HOME/.local/geth-1.11.6/geth"
export ROOT="$HOME/diplomes"
```

Lancer les trois commandes ci-dessous, une par terminal :

**Université**

```bash
"$GETH" --datadir "$ROOT/data/pow/universite" --networkid 42 --port 30303 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8551 \
  --http --http.addr 127.0.0.1 --http.port 8545 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.threads 1 --miner.etherbase 0xbFddCD20AB5De6925B314a8227A30578B0978525 \
  --unlock 0xbFddCD20AB5De6925B314a8227A30578B0978525 \
  --password "$ROOT/secrets/pow-universite.txt" --allow-insecure-unlock
```

**Ministère**

```bash
"$GETH" --datadir "$ROOT/data/pow/ministere" --networkid 42 --port 30304 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8552 \
  --http --http.addr 127.0.0.1 --http.port 8546 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.threads 1 --miner.etherbase 0x75E6ca62Cc601e4752023d3F157320763249E90b \
  --unlock 0x75E6ca62Cc601e4752023d3F157320763249E90b \
  --password "$ROOT/secrets/pow-ministere.txt" --allow-insecure-unlock
```

**Vérificateur**

```bash
"$GETH" --datadir "$ROOT/data/pow/verificateur" --networkid 42 --port 30305 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8553 \
  --http --http.addr 127.0.0.1 --http.port 8547 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.threads 1 --miner.etherbase 0x4bbBB17FAFBF968a04612E3B289573Fd504C21fd \
  --unlock 0x4bbBB17FAFBF968a04612E3B289573Fd504C21fd \
  --password "$ROOT/secrets/pow-verificateur.txt" --allow-insecure-unlock
```

`--allow-insecure-unlock` est utilisé ici uniquement pour le réseau local de TP. Le RPC doit rester lié à `127.0.0.1`; ne pas l'exposer sur Internet.

## 7. Connecter et vérifier les pairs PoW

Dans un quatrième terminal WSL, relève l'enode de chaque nœud :

```bash
export GETH="$HOME/.local/geth-1.11.6/geth"
"$GETH" attach http://127.0.0.1:8545
```

Dans la console JavaScript :

```javascript
admin.nodeInfo.enode
```

Répéter pour les ports `8546` et `8547`. Depuis chacun des trois nœuds, appeler `admin.addPeer(...)` pour les deux autres. Exemple de forme à compléter avec l'enode relevé :

```javascript
admin.addPeer("enode://<cle-publique-du-pair>@127.0.0.1:30304?discport=0")
```

Sur chacun des trois nœuds, contrôler :

```javascript
admin.peers
eth.blockNumber
eth.getBlock("latest").hash
```

Attendre que les têtes concordent et enregistrer les captures. Les ports/RPC `8545–8547` ne servent qu'à ce réseau à la fois.

## 8. Démarrer le réseau PoA

Arrêter les trois processus PoW avec `Ctrl+C`. Ouvrir trois nouveaux terminaux WSL et démarrer les nœuds PoA.

Dans chacun des trois terminaux, réinitialiser les variables :

```bash
export GETH="$HOME/.local/geth-1.11.6/geth"
export ROOT="$HOME/diplomes"
```

**Université**

```bash
"$GETH" --datadir "$ROOT/data/poa/universite" --networkid 42 --port 30303 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8551 \
  --http --http.addr 127.0.0.1 --http.port 8545 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.etherbase 0xd5Edf61BE4EEB1aF2C2Dd30dEF1A139604bdCC79 \
  --unlock 0xd5Edf61BE4EEB1aF2C2Dd30dEF1A139604bdCC79 \
  --password "$ROOT/secrets/poa-universite.txt" --allow-insecure-unlock
```

**Ministère**

```bash
"$GETH" --datadir "$ROOT/data/poa/ministere" --networkid 42 --port 30304 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8552 \
  --http --http.addr 127.0.0.1 --http.port 8546 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.etherbase 0xa958070AA4B527b537b4bc62Eda2AA1aa4fa7fa0 \
  --unlock 0xa958070AA4B527b537b4bc62Eda2AA1aa4fa7fa0 \
  --password "$ROOT/secrets/poa-ministere.txt" --allow-insecure-unlock
```

**Vérificateur**

```bash
"$GETH" --datadir "$ROOT/data/poa/verificateur" --networkid 42 --port 30305 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8553 \
  --http --http.addr 127.0.0.1 --http.port 8547 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.etherbase 0x023658E8f9f35659016a1B5198E4d693ea605e75 \
  --unlock 0x023658E8f9f35659016a1B5198E4d693ea605e75 \
  --password "$ROOT/secrets/poa-verificateur.txt" --allow-insecure-unlock
```

### 8.1 Relever les trois enodes PoA

Les enodes PoA sont propres aux datadirs PoA. **Ne réutilise pas les enodes PoW.**

Dans un terminal WSL séparé, attache-toi au nœud Université :

```bash
export GETH="$HOME/.local/geth-1.11.6/geth"
"$GETH" attach http://127.0.0.1:8545
```

À l'invite `>`, l'enode du nœud Université est :

```javascript
admin.nodeInfo.enode
```

Les enodes PoA relevés sont :

| Nœud | Enode |
|---|---|
| Université | `enode://e46a6c8ecdef9116903ec75824fe1582aaaafd814e13683c82b4c2a9127347d1f0840458eda86766fe17a5bbe4ff2580860bac2f15813ae4bd885c93faf9d74d@127.0.0.1:30303?discport=0` |
| Ministère | `enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0` |
| Vérificateur | `enode://19ee15c9b60d5876716681e431abd711b9ed26c691157da8117ad3f8d319b0e48c59865992f2529826bdb9a6e68e3e2756a6c66db06dbe69fc1574cf83df9e1b@127.0.0.1:30305?discport=0` |

Ils sont également inscrits dans la fiche [decisions-communes.md](./decisions-communes.md).

`exit` ou `Ctrl+D` ferme seulement la console attachée, pas le processus Geth.

### 8.2 Ajouter les pairs depuis chaque nœud

Dans chaque console attachée, ajoute les deux autres nœuds avec leur enode complet. Remplace chaque `<node-id-...>` par le node ID copié, sans les chevrons.

Dans la console Université (`8545`), exécute :

```javascript
admin.addPeer("enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0")
admin.addPeer("enode://19ee15c9b60d5876716681e431abd711b9ed26c691157da8117ad3f8d319b0e48c59865992f2529826bdb9a6e68e3e2756a6c66db06dbe69fc1574cf83df9e1b@127.0.0.1:30305?discport=0")
```

Dans la console Ministère (`8546`), exécute :

```javascript
admin.addPeer("enode://e46a6c8ecdef9116903ec75824fe1582aaaafd814e13683c82b4c2a9127347d1f0840458eda86766fe17a5bbe4ff2580860bac2f15813ae4bd885c93faf9d74d@127.0.0.1:30303?discport=0")
admin.addPeer("enode://19ee15c9b60d5876716681e431abd711b9ed26c691157da8117ad3f8d319b0e48c59865992f2529826bdb9a6e68e3e2756a6c66db06dbe69fc1574cf83df9e1b@127.0.0.1:30305?discport=0")
```

Dans la console Vérificateur (`8547`), exécute :

```javascript
admin.addPeer("enode://e46a6c8ecdef9116903ec75824fe1582aaaafd814e13683c82b4c2a9127347d1f0840458eda86766fe17a5bbe4ff2580860bac2f15813ae4bd885c93faf9d74d@127.0.0.1:30303?discport=0")
admin.addPeer("enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0")
```

`admin.addPeer` doit retourner `true` pour une requête acceptée.

### 8.3 Vérifier les connexions et la synchronisation

Dans chacune des trois consoles, exécute :

```javascript
admin.peers.length
admin.peers.map(p => p.network.remoteAddress)
eth.syncing
eth.blockNumber
eth.getBlock("latest").hash
```

Chaque nœud doit voir les deux autres pairs. Attends quelques secondes, puis compare de nouveau `eth.blockNumber` et le hash de tête sur les trois consoles; les valeurs doivent concorder. Si elles diffèrent, attends la synchronisation et vérifie les enodes, les ports et les journaux des processus. Prends une capture des commandes et résultats sur chaque nœud et reporte les enodes et le hash observé dans `decisions-communes.md`.

## 9. Terminer les tâches expérimentales et l'échange avec B

- Capturer les preuves de synchronisation PoW et PoA.
- Mesurer les intervalles de blocs, au moins 10 délais de confirmation par consensus et le CPU moyen de chaque processus; noter le matériel, l'OS, Geth et les paramètres du genesis.
- Réaliser les essais de résilience PoW et PoA, en consignant blocs, hashes et transactions en attente.
- Compléter la matrice STRIDE et la bibliographie dans [partie-a-guide.md](./partie-a-guide.md).
- Remplir les enodes et hashes observés dans [decisions-communes.md](./decisions-communes.md), puis transmettre ce document à B.
- Demander à B l'ABI finale, les adresses du contrat sur les deux réseaux et un JSON de preuve d'exemple pour développer/tester l'application de vérification.

Dans Git, ajouter les genesis, scripts, captures, mesures, documentation et exemples fictifs. Ne jamais ajouter les dossiers `data`, keystores ou fichiers de mots de passe.

Après avoir produit le CSV des dix transactions PoA dans `~/diplomes`, copie-le dans le dépôt depuis WSL :

```bash
export ROOT="$HOME/diplomes"
export PROJECT="/mnt/c/Users/Leith/Desktop/INSAT/GL5/blockchain/Projet blockchain"
mkdir -p "$PROJECT/mesures"
cp "$ROOT/mesures-poa-transactions.csv" "$PROJECT/mesures/"
ls -l "$PROJECT/mesures/mesures-poa-transactions.csv"
```

## 10. Basculer de PoA vers PoW et mesurer PoW

Les deux réseaux utilisent les mêmes ports. Il faut donc arrêter les processus PoA avant de démarrer PoW. Ne supprime pas et ne réinitialise pas les datadirs.

### 10.1 Arrêter PoA proprement

Dans chacune des trois fenêtres qui exécute un nœud PoA, appuie sur `Ctrl+C` et attends le retour à l'invite Bash. Dans les consoles ouvertes par `geth attach`, tape `exit` pour fermer seulement les consoles.

Vérifie qu'il ne reste plus de processus Geth PoA :

```bash
pgrep -a geth
```

S'il reste un processus Geth avec un chemin `/data/poa/`, retourne à sa fenêtre et arrête-le avec `Ctrl+C`. Ne démarre pas PoW tant qu'un processus n'écoute encore sur les ports RPC/P2P utilisés.

### 10.2 Démarrer PoW

Dans trois terminaux WSL séparés, réinitialise les variables :

```bash
export GETH="$HOME/.local/geth-1.11.6/geth"
export ROOT="$HOME/diplomes"
```

Puis reprends les commandes de démarrage PoW de la section 6, avec les datadirs `/data/pow/`, les comptes PoW et les ports RPC/P2P `8545–8547` / `30303–30305`. Pour rappel :

**Université**

```bash
"$GETH" --datadir "$ROOT/data/pow/universite" --networkid 42 --port 30303 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8551 \
  --http --http.addr 127.0.0.1 --http.port 8545 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.threads 1 --miner.etherbase 0xbFddCD20AB5De6925B314a8227A30578B0978525 \
  --unlock 0xbFddCD20AB5De6925B314a8227A30578B0978525 \
  --password "$ROOT/secrets/pow-universite.txt" --allow-insecure-unlock
```

**Ministère**

```bash
"$GETH" --datadir "$ROOT/data/pow/ministere" --networkid 42 --port 30304 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8552 \
  --http --http.addr 127.0.0.1 --http.port 8546 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.threads 1 --miner.etherbase 0x75E6ca62Cc601e4752023d3F157320763249E90b \
  --unlock 0x75E6ca62Cc601e4752023d3F157320763249E90b \
  --password "$ROOT/secrets/pow-ministere.txt" --allow-insecure-unlock
```

**Vérificateur**

```bash
"$GETH" --datadir "$ROOT/data/pow/verificateur" --networkid 42 --port 30305 \
  --authrpc.addr 127.0.0.1 --authrpc.port 8553 \
  --http --http.addr 127.0.0.1 --http.port 8547 \
  --http.api eth,net,web3,admin,txpool --nodiscover \
  --mine --miner.threads 1 --miner.etherbase 0x4bbBB17FAFBF968a04612E3B289573Fd504C21fd \
  --unlock 0x4bbBB17FAFBF968a04612E3B289573Fd504C21fd \
  --password "$ROOT/secrets/pow-verificateur.txt" --allow-insecure-unlock
```

Vérifie les processus : leurs arguments doivent contenir `/data/pow/`. C'est aussi un moyen de confirmer que tu as bien démarré PoW et non PoA.

### 10.3 Reconnecter les pairs PoW

Attache-toi aux RPC `8545`, `8546` et `8547` comme à la section 7. Les enodes PoW des datadirs existants sont ci-dessous; depuis la console de chaque nœud, ajoute les deux autres.

Depuis Université (`8545`) :

```javascript
admin.addPeer("enode://129c69ee72769a9a04beae05b546fc348eb59e082d29b6828b07a7ac5f9103bf58891eb3dbdd87f8f11878fa41535713510eaecb3d417513822ca496993e7da0@127.0.0.1:30304?discport=0")
admin.addPeer("enode://50a7e6683fb250e0a834f95e3bc8b866c7df9eca9d91a93e3832551b217634ed18eccc1b969675f12972ac6f2ca8993b71b13a58aebdc3c472a45a5e102fb4b4@127.0.0.1:30305?discport=0")
```

Depuis Ministère (`8546`) :

```javascript
admin.addPeer("enode://3e4b13ab7a2800aa9cc520481c7746ebfdd8e9a0caf60f8fd6a489eaf970793367f93f9ff6bf1c8739cb5d3dc8b3b84847e7e489b36dfd24e7285d350f4a2f8a@127.0.0.1:30303?discport=0")
admin.addPeer("enode://50a7e6683fb250e0a834f95e3bc8b866c7df9eca9d91a93e3832551b217634ed18eccc1b969675f12972ac6f2ca8993b71b13a58aebdc3c472a45a5e102fb4b4@127.0.0.1:30305?discport=0")
```

Depuis Vérificateur (`8547`) :

```javascript
admin.addPeer("enode://3e4b13ab7a2800aa9cc520481c7746ebfdd8e9a0caf60f8fd6a489eaf970793367f93f9ff6bf1c8739cb5d3dc8b3b84847e7e489b36dfd24e7285d350f4a2f8a@127.0.0.1:30303?discport=0")
admin.addPeer("enode://129c69ee72769a9a04beae05b546fc348eb59e082d29b6828b07a7ac5f9103bf58891eb3dbdd87f8f11878fa41535713510eaecb3d417513822ca496993e7da0@127.0.0.1:30304?discport=0")
```

Sur chaque nœud, vérifie :

```javascript
admin.peers.length
eth.syncing
eth.blockNumber
eth.getBlock("latest").hash
```

Attends la synchronisation, puis compare le hash d'un numéro de bloc commun aux trois nœuds et conserve les captures.

### 10.4 Mesurer le temps entre blocs PoW

Dans la console attachée à l'Université PoW (`8545`), colle ce bloc JavaScript :

```javascript
var endBlock = eth.blockNumber;
var startBlock = Math.max(1, endBlock - 20);
var timestamps = [];
for (var n = startBlock; n <= endBlock; n++) {
  timestamps.push(Number(eth.getBlock(n).timestamp));
}
var intervals = [];
for (var i = 1; i < timestamps.length; i++) {
  intervals.push(timestamps[i] - timestamps[i - 1]);
}
var mean = intervals.reduce((sum, x) => sum + x, 0) / intervals.length;
var stdDev = Math.sqrt(
  intervals.reduce((sum, x) => sum + (x - mean) ** 2, 0) /
  (intervals.length - 1)
);
({from: startBlock, to: endBlock, intervals: intervals, meanSeconds: mean, stdDevSeconds: stdDev})
```

Note les 20 intervalles, la moyenne et l'écart-type. Les mesures dépendent de la difficulté `0x20000` et de la puissance CPU disponible; ne suppose pas que le résultat sera identique à Clique.

### 10.5 Mesurer 10 confirmations PoW

Dans un terminal WSL, exécute ce script Python :

```bash
python3 - <<'PY'
import csv
import json
import time
import urllib.request
from datetime import datetime, timezone

rpc_url = "http://127.0.0.1:8545"
sender = "0xbFddCD20AB5De6925B314a8227A30578B0978525"
recipient = "0x75E6ca62Cc601e4752023d3F157320763249E90b"
output = "/home/leith/diplomes/mesures-pow-transactions.csv"
request_id = 0

def rpc(method, params):
    global request_id
    request_id += 1
    body = json.dumps({
        "jsonrpc": "2.0", "id": request_id,
        "method": method, "params": params
    }).encode()
    req = urllib.request.Request(
        rpc_url, data=body, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        result = json.loads(response.read())
    if "error" in result:
        raise RuntimeError(result["error"])
    return result["result"]

with open(output, "w", newline="", encoding="utf-8") as file:
    writer = csv.writer(file)
    writer.writerow(["tx_hash", "sent_utc", "confirmation_ms", "block", "status"])

    for i in range(10):
        sent_utc = datetime.now(timezone.utc).isoformat()
        started = time.monotonic()
        tx_hash = rpc("eth_sendTransaction", [{
            "from": sender,
            "to": recipient,
            "value": "0x2386f26fc10000",
            "gas": "0x5208"
        }])

        deadline = time.monotonic() + 120
        receipt = None
        while time.monotonic() < deadline:
            receipt = rpc("eth_getTransactionReceipt", [tx_hash])
            if receipt is not None:
                break
            time.sleep(0.1)

        if receipt is None:
            raise TimeoutError("Aucune inclusion après 120 secondes pour " + tx_hash)

        elapsed_ms = round((time.monotonic() - started) * 1000, 1)
        block = int(receipt["blockNumber"], 16)
        status = int(receipt["status"], 16)
        writer.writerow([tx_hash, sent_utc, elapsed_ms, block, status])
        file.flush()
        print(i + 1, tx_hash, elapsed_ms, "ms", "bloc", block, "status", status)

print("CSV enregistré :", output)
PY
```

Le compte Université PoW est déverrouillé pour les transferts; `status` doit être `1`. Copie ensuite le CSV dans le dossier `mesures/` du dépôt.

```bash
mkdir -p "$PROJECT/mesures"
cp "$ROOT/mesures-pow-transactions.csv" "$PROJECT/mesures/"
```

### 10.6 Mesurer le CPU PoW

Relève les PID des trois processus dont les arguments contiennent `/data/pow/` :

```bash
pgrep -a geth
```

Utilise ces trois PID (pas ceux des commandes `geth attach`) pour mesurer environ une minute. Exemple, en remplaçant les PID :

```bash
top -b -d 5 -n 12 -p PID_UNIVERSITE,PID_MINISTERE,PID_VERIFICATEUR \
  | tee "$ROOT/cpu-pow.txt"
cp "$ROOT/cpu-pow.txt" "$PROJECT/mesures/"
```

Copie également les valeurs calculées dans le tableau de mesures de [partie-a-guide.md](./partie-a-guide.md), avec la difficulté PoW, les caractéristiques de la machine et les résultats bruts.

## 11. Relever le CPU PoA après les mesures PoW

Les comptes et datadirs PoA existent déjà : ne relance ni `account new`, ni `geth init`. Cette procédure suppose que les trois processus PoW sont actuellement lancés.

1. Ferme les consoles `geth attach` avec `exit`. Dans les trois terminaux des nœuds PoW, fais `Ctrl+C` et attends l'invite Bash.
2. Vérifie que les processus PoW sont arrêtés :

   ```bash
   pgrep -af "$ROOT/data/pow/"
   ```

   La commande ne doit afficher aucun nœud PoW.

3. Dans trois terminaux WSL séparés, relance les trois commandes de démarrage PoA de la section 8 (datadirs `/data/poa/`, comptes PoA, ports P2P `30303–30305`, RPC `8545–8547` et AuthRPC `8551–8553`). N'utilise pas les datadirs PoW.
4. Attache-toi au RPC Université (`8545`) et connecte le maillage PoA en utilisant les enodes enregistrés à la section 8.1 :

   ```bash
   "$GETH" attach http://127.0.0.1:8545
   ```

   Dans la console Geth, ajoute le Ministère et le Vérificateur avec `admin.addPeer(...)`, en copiant leurs enodes PoA complets. Ensuite, attache-toi au RPC Ministère (`8546`) et ajoute le Vérificateur. Ces trois connexions forment le maillage complet à trois nœuds.
5. Attends quelques secondes, puis vérifie sur les trois RPC `admin.peers.length` vaut `2` et `eth.syncing` vaut `false`.
6. Dans un terminal WSL séparé, relève le CPU moyen pendant 12 échantillons de 5 s :

   ```bash
   export ROOT="$HOME/diplomes"
   export PROJECT="/mnt/c/Users/Leith/Desktop/INSAT/GL5/blockchain/Projet blockchain"

   PID_UNIVERSITE=$(pgrep -f -- "$ROOT/data/poa/universite" | head -n 1)
   PID_MINISTERE=$(pgrep -f -- "$ROOT/data/poa/ministere" | head -n 1)
   PID_VERIFICATEUR=$(pgrep -f -- "$ROOT/data/poa/verificateur" | head -n 1)
   printf 'Université=%s Ministère=%s Vérificateur=%s\n' \
     "$PID_UNIVERSITE" "$PID_MINISTERE" "$PID_VERIFICATEUR"

   mkdir -p "$PROJECT/mesures"
   top -b -d 5 -n 12 \
     -p "$PID_UNIVERSITE,$PID_MINISTERE,$PID_VERIFICATEUR" \
     | tee "$ROOT/cpu-poa.txt"
   cp "$ROOT/cpu-poa.txt" "$PROJECT/mesures/"
   ```

   Vérifie que les trois PID sont renseignés avant de lancer `top`. Laisse la commande aller jusqu'au retour de l'invite Bash.
7. Calcule les moyennes à partir des 12 échantillons (remplace les PID par ceux affichés à l'étape précédente) :

   ```bash
   awk -v u="$PID_UNIVERSITE" -v m="$PID_MINISTERE" -v v="$PID_VERIFICATEUR" \
   '($1==u || $1==m || $1==v) {
     sum[$1]+=$9
     count[$1]++
   }
   END {
     for (pid in sum)
       printf "PID %s : %.1f%% moyen, %d échantillons\n", pid, sum[pid]/count[pid], count[pid]
   }' "$ROOT/cpu-poa.txt"
   ```

   Reporte les moyennes dans les colonnes Clique du tableau en associant les PID aux datadirs affichés à l'étape précédente.

## 12. Essais de résilience demandés

Ne lance les commandes `admin.removePeer` et `admin.addPeer` dans une console JavaScript Geth (`>`), pas dans Bash. Les enodes ci-dessous sont attachés à la configuration indiquée; ne mélange jamais les enodes PoW et PoA. Comme `admin.addPeer` configure le pair pour qu'il soit redialé, retire le lien depuis les deux extrémités pour le maintenir coupé. Pour chaque essai, conserve les observations avant, pendant et après. `txpool.status` peut rester à zéro : dans ce cas, note simplement qu'aucune transaction n'était en attente.

### 12.1 État à relever

Sur chacun des nœuds concernés, exécute et note l'heure, le consensus et l'essai :

```javascript
admin.peers.length
eth.syncing
eth.blockNumber
eth.getBlock("latest").hash
txpool.status
```

Pour comparer la synchronisation après reconnexion, relève les hauteurs des trois nœuds, prends le plus petit numéro commun `N`, puis exécute `eth.getBlock(N).hash` sur chacun. Les hashes doivent concorder.

### 12.2 PoA — déconnexion temporaire d'un nœud

Le maillage complet PoA comprend Université–Ministère, Université–Vérificateur et Ministère–Vérificateur. Isole temporairement le Ministère en coupant ses deux liens, tout en laissant Université et Vérificateur connectés.

1. Dans la console Université (`8545`), retire le lien vers le Ministère :

   ```javascript
   admin.removePeer("enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0")
   ```

2. Dans la console Ministère (`8546`), retire aussi son lien vers l'Université :

   ```javascript
   admin.removePeer("enode://e46a6c8ecdef9116903ec75824fe1582aaaafd814e13683c82b4c2a9127347d1f0840458eda86766fe17a5bbe4ff2580860bac2f15813ae4bd885c93faf9d74d@127.0.0.1:30303?discport=0")
   ```

3. Dans la console Vérificateur (`8547`), retire le lien vers le Ministère :

   ```javascript
   admin.removePeer("enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0")
   ```

4. Dans la console Ministère (`8546`), retire aussi son lien vers le Vérificateur :

   ```javascript
   admin.removePeer("enode://19ee15c9b60d5876716681e431abd711b9ed26c691157da8117ad3f8d319b0e48c59865992f2529826bdb9a6e68e3e2756a6c66db06dbe69fc1574cf83df9e1b@127.0.0.1:30305?discport=0")
   ```

5. Relève l'état des trois nœuds. Attendu : Université a 1 pair, Ministère 0, Vérificateur 1. Note les hauteurs, hashes et `txpool.status`.
6. Rétablis le lien Université–Ministère depuis la console Université :

   ```javascript
   admin.addPeer("enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0")
   ```

   Puis rétablis le lien Université–Ministère depuis la console Ministère :

   ```javascript
   admin.addPeer("enode://e46a6c8ecdef9116903ec75824fe1582aaaafd814e13683c82b4c2a9127347d1f0840458eda86766fe17a5bbe4ff2580860bac2f15813ae4bd885c93faf9d74d@127.0.0.1:30303?discport=0")
   ```

   Rétablis également le lien Ministère–Vérificateur depuis Vérificateur :

   ```javascript
   admin.addPeer("enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0")
   ```

5. Vérifie que les trois nœuds ont de nouveau 2 pairs.

### 12.3 PoA — partition 2+1 et reconnexion

1. Coupe les liens vers le Vérificateur aux deux extrémités de chaque lien.

   Depuis Université (`8545`) :

   ```javascript
   admin.removePeer("enode://19ee15c9b60d5876716681e431abd711b9ed26c691157da8117ad3f8d319b0e48c59865992f2529826bdb9a6e68e3e2756a6c66db06dbe69fc1574cf83df9e1b@127.0.0.1:30305?discport=0")
   ```

   Depuis Ministère (`8546`) :

   ```javascript
   admin.removePeer("enode://19ee15c9b60d5876716681e431abd711b9ed26c691157da8117ad3f8d319b0e48c59865992f2529826bdb9a6e68e3e2756a6c66db06dbe69fc1574cf83df9e1b@127.0.0.1:30305?discport=0")
   ```

   Depuis Vérificateur (`8547`), retire également le lien vers Université :

   ```javascript
   admin.removePeer("enode://e46a6c8ecdef9116903ec75824fe1582aaaafd814e13683c82b4c2a9127347d1f0840458eda86766fe17a5bbe4ff2580860bac2f15813ae4bd885c93faf9d74d@127.0.0.1:30303?discport=0")
   ```

   Toujours depuis Vérificateur, retire le lien vers Ministère :

   ```javascript
   admin.removePeer("enode://e01c7d631094a1d7b999ef62573e761c24328cbe90dd0f4c4b0c737b34e07867b06b4b422aab447812efcc5f579dadf5a0657bb8c72181412ff7a71991c6674b@127.0.0.1:30304?discport=0")
   ```

2. Vérifie les pairs : Université `1`, Ministère `1`, Vérificateur `0`. Sur chaque nœud relève les hauteurs, hashes et `txpool.status`; attends une courte période puis relève-les à nouveau. Note les transactions en attente et la production de blocs observées de chaque côté.
3. Reconnecte le Vérificateur depuis Université et Ministère en répétant `admin.addPeer` avec son enode PoA ci-dessus.
4. Attends le retour de `eth.syncing == false`, puis compare le hash d'un même bloc sur les trois nœuds et relève les reçus/transactions en attente.

### 12.4 PoA — arrêt/redémarrage d'un nœud signataire

L'arrêt/redémarrage du Ministère que tu as déjà réalisé compte pour cet essai si tu as observé la production des deux signataires restants et vérifié la resynchronisation après redémarrage. Si une de ces observations manque, répète uniquement la partie manquante : arrête le Ministère avec `Ctrl+C`, note si les blocs continuent sur Université et Vérificateur, redémarre avec la commande PoA de la section 8, restaure ses pairs et vérifie la synchronisation. L'essai avec un seul signataire restant n'est pas demandé par l'énoncé.

### 12.5 Passer de PoA à PoW

Après les essais PoA, ferme les consoles `geth attach` avec `exit`, puis arrête les trois processus PoA par `Ctrl+C`. Vérifie qu'ils sont arrêtés :

```bash
pgrep -af "$ROOT/data/poa/"
```

Démarre ensuite les trois commandes PoW de la section 10.2 et rétablis le maillage PoW de la section 10.3. Vérifie que les processus ont `/data/pow/` dans leur ligne de commande avant les essais.

### 12.6 PoW — arrêt/redémarrage du Ministère

1. Dans le terminal où tourne le nœud Ministère PoW, appuie sur `Ctrl+C`.
2. Sur Université et Vérificateur, relève les valeurs de la section 12.1. Attends un court intervalle, relève les têtes à nouveau et note si la production continue.
3. Redémarre le Ministère en relançant sa commande PoW de la section 10.2 avec le même datadir.
4. Dans une nouvelle console attachée au Ministère (`8546`), rétablis ses pairs :

   ```javascript
   admin.addPeer("enode://3e4b13ab7a2800aa9cc520481c7746ebfdd8e9a0caf60f8fd6a489eaf970793367f93f9ff6bf1c8739cb5d3dc8b3b84847e7e489b36dfd24e7285d350f4a2f8a@127.0.0.1:30303?discport=0")
   admin.addPeer("enode://50a7e6683fb250e0a834f95e3bc8b866c7df9eca9d91a93e3832551b217634ed18eccc1b969675f12972ac6f2ca8993b71b13a58aebdc3c472a45a5e102fb4b4@127.0.0.1:30305?discport=0")
   ```

5. Attends `eth.syncing == false`; vérifie deux pairs sur chaque nœud et compare un hash de bloc commun.

### 12.7 PoW — déconnexion temporaire d'un nœud

Isole temporairement le Ministère en coupant les deux liens qui le relient au réseau.

Depuis Université (`8545`), coupe le lien vers le Ministère :

```javascript
admin.removePeer("enode://129c69ee72769a9a04beae05b546fc348eb59e082d29b6828b07a7ac5f9103bf58891eb3dbdd87f8f11878fa41535713510eaecb3d417513822ca496993e7da0@127.0.0.1:30304?discport=0")
```

Depuis Ministère (`8546`), coupe aussi le lien vers Université :

```javascript
admin.removePeer("enode://3e4b13ab7a2800aa9cc520481c7746ebfdd8e9a0caf60f8fd6a489eaf970793367f93f9ff6bf1c8739cb5d3dc8b3b84847e7e489b36dfd24e7285d350f4a2f8a@127.0.0.1:30303?discport=0")
```

Depuis Vérificateur (`8547`), coupe le lien vers le Ministère :

```javascript
admin.removePeer("enode://129c69ee72769a9a04beae05b546fc348eb59e082d29b6828b07a7ac5f9103bf58891eb3dbdd87f8f11878fa41535713510eaecb3d417513822ca496993e7da0@127.0.0.1:30304?discport=0")
```

Depuis Ministère, retire également le lien vers Vérificateur :

```javascript
admin.removePeer("enode://50a7e6683fb250e0a834f95e3bc8b866c7df9eca9d91a93e3832551b217634ed18eccc1b969675f12972ac6f2ca8993b71b13a58aebdc3c472a45a5e102fb4b4@127.0.0.1:30305?discport=0")
```

Relève les pairs, têtes et pools des trois nœuds. Attendu : Université 1 pair, Ministère 0, Vérificateur 1. Puis rétablis le lien Université–Ministère :

```javascript
admin.addPeer("enode://129c69ee72769a9a04beae05b546fc348eb59e082d29b6828b07a7ac5f9103bf58891eb3dbdd87f8f11878fa41535713510eaecb3d417513822ca496993e7da0@127.0.0.1:30304?discport=0")
```

Depuis Ministère, rétablis le lien vers Université avec la commande `admin.addPeer` correspondante. Depuis Vérificateur, rétablis le lien vers Ministère. Vérifie le retour du maillage complet.

### 12.8 PoW — partition 2+1 et reconnexion

1. Retire les liens vers Vérificateur aux deux extrémités de chaque lien. Depuis Université (`8545`) :

   ```javascript
   admin.removePeer("enode://50a7e6683fb250e0a834f95e3bc8b866c7df9eca9d91a93e3832551b217634ed18eccc1b969675f12972ac6f2ca8993b71b13a58aebdc3c472a45a5e102fb4b4@127.0.0.1:30305?discport=0")
   ```

2. Depuis Ministère (`8546`), retire aussi le Vérificateur avec le même enode.
3. Depuis Vérificateur (`8547`), retire les liens vers Université et Ministère avec `admin.removePeer` et leurs enodes PoW inscrits dans [decisions-communes.md](./decisions-communes.md).
4. Vérifie que les pairs sont Université `1`, Ministère `1`, Vérificateur `0`. Relève plusieurs fois numéros/hashes et `txpool.status` des trois nœuds pendant la séparation.
5. Reconnecte depuis Université et Ministère avec `admin.addPeer` et l'enode PoW du Vérificateur ci-dessus.
6. Attends la synchronisation, vérifie les hauteurs/hashes communs et rapporte toute transaction en attente ou réorganisation observée.

Pour chaque essai, conserve au minimum une capture ou un relevé avant, pendant et après; écris les observations et leur interprétation dans le rapport. Ne décris comme observée une réorganisation que si les hauteurs et hashes recueillis la démontrent.

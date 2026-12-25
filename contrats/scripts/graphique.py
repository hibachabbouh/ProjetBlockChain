# python3 scripts/graphique.py localhost
import csv, sys, pathlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

net = sys.argv[1] if len(sys.argv) > 1 else "localhost"
d = pathlib.Path(__file__).resolve().parents[2] / "mesures"
rows = list(csv.DictReader(open(d / f"gas-{net}.csv")))
n = [int(r["N"]) for r in rows]
plt.plot(n, [int(r["individuel_gas"]) for r in rows], "o-", label="Émission individuelle")
plt.plot(n, [int(r["lot_gas"]) for r in rows], "s-", label="Lot (racine de Merkle)")
plt.xlabel("Nombre de diplômes"); plt.ylabel("Gas consommé"); plt.title(f"Coût d'émission ({net})")
plt.legend(); plt.grid(True); plt.tight_layout()
plt.savefig(d / f"gas-{net}.png", dpi=150)
print("Graphique :", d / f"gas-{net}.png")

# Yousecops-IAM-Migration-Planner

> **Planificateur de Migration IAM/IGA piloté par les dépendances (100 % Navigateur · React 18 + IndexedDB) — Graphe SVG interactif avec déplacement libre, Détection de cycles (Tarjan SCC), Chemin Critique CPM & Simulateur de retard, Assistant Plan & Suggestions Contextuelles, 6 Scénarios, 4 Thèmes (*Workflow Midnight* par défaut) et Exports CSV / XLSX / SVG / PDF.**

![Graphe & Impact — Workflow Midnight](docs/screenshots/graph-midnight.png)

---

## Contexte du Projet (Project Context)

Lors d'un onboarding applicatif ou d'une migration IAM/IGA (ancien annuaire vers Entra ID, remplacement d'IGA, déploiement d'un coffre PAM), les dépendances cachées (connecteur avant annuaire, compte de service oublié hors du PAM) sont la première cause de retard et de rollback.

**Yousecops-IAM-Migration-Planner** calcule automatiquement l'ordre exact des vagues à partir des dépendances (`vague = 1 + max(vagues des dépendances)`, ou `0` sans dépendance), détecte les cycles, identifie le chemin critique et permet de simuler l'impact d'un retard en 1 clic — **100 % côté client** sans aucune fuite d'architecture IAM.

---

## Captures d'Écran (Screenshots)

| Assistant Plan & Suggestions Contextuelles | 6 Scénarios & Simulations Prêts à Lancer |
| :---: | :---: |
| ![Assistant Plan & Liens](docs/screenshots/plan-builder.png) | ![Scénarios & Simulations](docs/screenshots/scenarios-guide.png) |

---

## Fonctionnalités Clés

- **4 Thèmes Intégrés** : `Workflow Midnight` *(défaut)*, `Control Emerald`, `Wave Charcoal`, `Tree Infographic` + bascule **FR / EN**.
- **Graphe SVG Enrichi & Glisser-Déposer Libre** :
  - Colonnes *swimlanes* par vague, ports d'entrée/sortie, barres de type colorées et badges de liens (`data`, `auth`, `provisioning`, `governance`, `secrets`).
  - Déplacement libre des nœuds à la souris (sauvegardé dans `IndexedDB`), Zoom `60%–160%`, bouton **Réorganiser Auto** et lecture animée vague par vague (`Vague suivante`, `Lecture auto`, `prefers-reduced-motion`).
- **Assistant Plan & Suggestions Contextuelles** : ajout rapide de blocs IAM standards et détection automatique des liens manquants (`service_account → pam:secrets`, `app → idp:auth` / `iga:provisioning`, etc.).
- **Détection de Cycles (Tarjan SCC) & Chemin Critique (CPM)** : ruptures recommandées (priorité gouvernance) + simulateur de retard (`+N` jours) + formule transparente du score de risque (`0–100`).
- **6 Scénarios d'Entreprise** + **Centre de Guide & Connaissances (5 onglets)** : Jeu B.13, Entra ID, Remplacement IGA, Déploiement PAM, Cycle IGA ↔ ITSM, Onboarding Multi-Apps Zero Trust.
- **Exports Sécurisés** (neutralisation d'injection de formules `= + - @`) : **Classeur Excel `.xlsx` (4 onglets)**, **Plan CSV**, **Graphe SVG**, **Rapport Synthèse HTML/PDF**, **Sauvegarde JSON**.

---

## Démarrage Rapide & Tests

```bash
git clone https://github.com/Y0C3F/Yousecops-IAM-Migration-Planner.git
cd Yousecops-IAM-Migration-Planner
node tests/engine.test.js
python -m http.server 8775 --bind 127.0.0.1
```

Ouvrez ensuite `http://127.0.0.1:8775/` dans votre navigateur (voir [MODE_OPERATOIRE.md](MODE_OPERATOIRE.md)).

---

## Licence

Distribué sous licence **MIT** — voir [LICENSE](LICENSE).

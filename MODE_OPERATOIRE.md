# Mode Opératoire — Yousecops-IAM-Migration-Planner

Guide pratique pour modéliser vos composants IAM/IGA, détecter les cycles et générer le plan de migration par vagues.

---

## 1. Charger ou Construire votre Inventaire IAM

1. **Depuis un scénario existant** : utilisez la barre **Scénarios :** en haut du graphe (*Référence*, *IdP / Cloud*, *IGA*, *PAM / Secrets*, *Cycle SCC*, *Onboarding*).
2. **Depuis l'Assistant Plan & Liens** : ajoutez des blocs standards en 1 clic et cliquez sur **+ Appliquer** / **Tout appliquer** sur les suggestions contextuelles de dépendances.
3. **Depuis un fichier CSV / XLSX** : importez votre inventaire dans **Import & Validation** (en-têtes : `id, name, type, depends_on, protocol, owner, criticality, complexity, duration_days, notes` ; liens `idCible:typeLien` séparés par `;`).

---

## 2. Analyser le Graphe, les Vagues & l'Impact

- Cliquez sur **Vague suivante** ou **Lecture auto** pour animer la progression de la Vague 0 (socle) jusqu'aux applications finales.
- **Déplacement libre** : glissez-déposez n'importe quel nœud sur le canevas SVG (les courbes de Bézier suivent en direct). Cliquez sur **Réorganiser Auto** pour restaurer la disposition par colonnes.
- **Simulateur de retard** : cliquez sur un nœud (ou sur **Simuler Retard Critique**) et saisissez un nombre de jours de retard pour voir immédiatement les composants décalés et la nouvelle date de fin.

---

## 3. Résoudre les Cycles & Suivre l'Exécution

- Consultez **Cycles & Risques** pour repérer les boucles (`IGA ↔ ITSM`, `IdP ↔ PAM`) et les ruptures recommandées.
- Dans **Suivi Exécution**, mettez à jour le statut (`À faire`, `En cours`, `Migré`, `Bloqué`). Passer un composant en `En cours` avant ses dépendances déclenche une alerte et journalise une dérogation.

---

## 4. Exporter les Livrables Comité

- **Classeur XLSX (4 onglets)** : `Composants`, `Dependances`, `Plan par vague`, `Risques` (cellules protégées contre l'injection de formules).
- **Plan CSV**, **Graphe SVG**, **Rapport Synthèse (PDF/HTML)**, **Checklist Go/No-Go (B.8)** et **Sauvegarde JSON**.

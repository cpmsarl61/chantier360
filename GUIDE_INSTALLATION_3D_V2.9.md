# Chantier360 — Mes Projets V2.9.5 (Architecture Intégrée 3D Maxon + BIM 4D/5D BEXEL Manager)

## Nouveautés de cette version V2.9.5
En plus de tous les correctifs V2.8 (paie des ouvriers, pointage groupé, petits achats, reçus PDF) et du rendu 3D photoréaliste PBR/CSG, cette archive intègre l'approche **BIM 3D + 4D (Planning) + 5D (Coûts)** de **BEXEL Manager** :

1. **Interopérabilité IFC (Import & Export)** :
   - Import de maquettes `.ifc` issues de **Revit**, **ArchiCAD** ou **BEXEL Manager** (`ifcExchange.ts`).
   - Export direct de votre chantier au format standard **IFC4** (`Exporter IFC 4D/5D (BEXEL)`).
2. **Double Mode de Visualisation dans la scène 3D** :
   - **3D PBR Réaliste** : rendu matériaux physiques, éclairage solaire dynamique et coupes intérieures.
   - **4D Prévu vs Réel** : coloration automatique des murs, dalles, poteaux et pièces selon l'écart entre l'avancement prévu au planning et l'avancement réel constaté.
   - **5D Contrôle Coûts** : détection visuelle immédiate des dépassements budgétaires par composant.
3. **Indicateurs de Valeur Acquise (EVM) & Matrice Composant par Composant** :
   - Calcul automatique du **Budget Prévu (BAC)**, de la **Valeur Acquise (EV)**, du **Coût Réel (AC)**, de l'**Indice de Performance Délai (SPI)** et de l'**Indice de Performance Coût (CPI)** en **GNF**.
   - Inspecteur 3D/4D/5D au clic sur n'importe quel élément de la maquette.

## Installation (A à Z)
```bash
npm install
npm run sync:frontend
npm run prisma:generate
npm run build
```

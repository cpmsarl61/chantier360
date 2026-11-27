# Mes projets — analyse, corrections et améliorations (V2.8)

## 1. Constat : ce qui empêchait d'utiliser le module sur un vrai chantier

| # | Problème (vérifié en exécutant le code) | Conséquence |
|---|---|---|
| 1 | Aucun salaire, aucune avance ni reçu pour les ouvriers (la V2.7 le dit elle-même). | Impossible de savoir ce qu'on doit à un ouvrier ni de le payer proprement. |
| 2 | Un petit achat exigeait : fournisseur + ligne budgétaire + facture (n°, échéance) + paiement = 4 fiches et 4 approbations (8 actions). | Personne ne saisit un sac de ciment ainsi. |
| 3 | Pointage : une fenêtre par ouvrier et par jour, puis une approbation chacune. 15 ouvriers = 30 actions/jour, une version du projet par action. | Saisie abandonnée en pratique ; conflits « modifié dans une autre fenêtre ». |
| 4 | Tout enregistrement crée une fiche « à valider » ; le chef doit approuver chaque ligne. | Lourdeur, oublis d'approbation, totaux faux. |
| 5 | Marquer un ouvrier « indisponible » était refusé tant qu'il avait une affectation en cours (et le contrôle dépendait de la date du jour). | Impossible d'enregistrer une maladie sans annuler l'affectation. |
| 6 | Limite de 5 000 lignes par projet : 15 ouvriers pointés 6 j/semaine = 4 680 lignes en un an. | Le projet se bloque dès la première année. |
| 7 | Chaque enregistrement stocke une copie complète du dossier (révision). 2 000 lignes × 500 enregistrements ≈ 0,5 Go. | Base qui grossit très vite (voir §3). |
| 8 | Aucun reçu / bon imprimable pour les décaissements du projet. | Pas de preuve signée par l'ouvrier ou le vendeur. |
| 9 | Pièces limitées à 3 Mio, sans compression : une photo de téléphone dépasse souvent. | Photo de reçu refusée. |
| 10 | Fichier `.env` (adresse de base de données, JWT_SECRET) présent dans le zip. | Secrets exposés si le zip circule. |

## 2. Corrections et ajouts livrés dans cette version

**Petits achats et dépenses** (menu Achats) : libellé, payé à, montant, date, mode, n° de reçu, photo. Ligne budgétaire facultative ; sans ligne, la dépense est signalée « hors budget » mais compte dans le coût final. Réduit à 1 fiche.

**Paie et avances des ouvriers** (menu Exécution) :
- salaire par journée sur la fiche ouvrier ;
- gagné = journées de présence approuvées × salaire (une journée par date, même avec plusieurs affectations) ;
- avance ou salaire, avec déduction automatique des avances ;
- un salaire ne peut jamais dépasser le gagné ; une avance au-delà est autorisée mais signalée et bloque la clôture ;
- tableau « Paie des ouvriers » : jours, gagné, versé, avances, reste dû, boutons « Payer le solde » et « Avance » ;
- alertes « salaires à payer », « dépenses hors budget » ; la trésorerie, l'engagé et le coût prévisionnel intègrent ces dépenses.

**Reçus PDF** (expenses, paie, règlements) : numéro stable (DEP/PAIE/REG-année-n°), montant en chiffres et en lettres, situation de l'ouvrier, mode, référence, zones de signature (bénéficiaire, payeur, chef). Marqué « BROUILLON » tant que non approuvé ; refusé si l'opération est annulée.

**Pointage du jour groupé** : une grille pour toute l'équipe, « Tout le monde présent (8 h) », enregistrement en une seule version, option « Enregistrer et approuver » pour le chef. Re-pointer le même jour met à jour la ligne.

**Approbation immédiate** : case « Approuver immédiatement » pour le chef (cochée par défaut sauf pour les opérations financières, immuables après approbation).

**Actions rapides** sur la vue d'ensemble : petit achat, pointage du jour, paie/avance, journal du jour.

**Corrections** : ouvrier indisponible (contrôle déplacé à la création/approbation d'une affectation, plus d'effet de l'horloge) ; limite relevée à 15 000 lignes ; clôture bloquée tant que des salaires sont dus ; exports Excel/PDF complétés (situation des ouvriers, petits achats).

Aucune migration SQL : tout reste dans l'espace de travail JSON du projet.

## 3. À faire ensuite (recommandations, non livrées)

1. **Structurer les données** : sortir `attendance`, `expenses`, `wagePayments` du JSON vers de vraies tables, et ne plus stocker de copie complète à chaque version (stocker seulement la différence). Priorité haute avant usage prolongé.
2. ~~Photos de reçus~~ : réduction automatique et accès appareil photo livrés (V2.8). Reste : stockage objet (Supabase Storage).
3. **Demi-journées et paie à l'heure** : option par ouvrier.
4. ~~Journal quotidien par tâche~~ : livré (V2.8) — champ « Avancement après cette journée » dans le Journal de chantier ; à l'approbation, la tâche suit le journal (jamais en arrière), avec historique daté dans le détail de la tâche.
5. **Fonctionnement hors ligne** (pointage sur chantier sans réseau).
6. **Alerte WhatsApp/SMS** au chef en cas d'écart budget ou de salaires dus.
7. **Sécurité** : régénérer `JWT_SECRET` et le mot de passe de la base (le `.env` est dans le zip), sortir `.env` des archives.
8. **Simplifier le vocabulaire** (avenants, imputations) avec un mode « simple » qui masque les modules avancés.

## 4. Vérifications
- 13 nouveaux tests (dépenses, pointage groupé, paie, avances, rôles, reçus PDF, exports, interface) : réussis.
- Suite complète : 124 tests réussis sur 128. Les 4 échecs (`features`, `hardening`, `interface`, `regression`) viennent du client Prisma non généré dans l'environnement d'analyse (`prisma generate` requis) ; ils ne touchent pas au module projets.
- Non vérifié : compilation Next.js complète et essai dans un navigateur — à faire avec `npm ci && npm run build` avant déploiement.

## 5. Installation
Copier les fichiers du dossier sur le projet (mêmes chemins), puis `npm run sync:frontend`, `npm run build`. Redémarrer l'API.

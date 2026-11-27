# CHANTIER360 v8 — espaces de travail partagés

La version v8 reprend la maquette 3D et les modules métier de la version locale. Un même compte peut appartenir à plusieurs entreprises. Chaque espace conserve ses chantiers dans Supabase. Un contrôle de révision bloque les enregistrements concurrents.

| Profil | Consulter | Modifier les chantiers | Gérer les accès |
|---|---|---|---|
| Administrateur de l’entreprise | Oui | Oui | Oui |
| Éditeur | Oui | Oui | |
| Lecteur | Oui | | |

Le créateur de l’entreprise devient administrateur. L’ajout d’un collaborateur s’effectue à partir de l’identifiant affiché dans son compte après inscription. Les trois profils sont des autorisations par espace. Les droits fins par module, l’audit serveur des inspections, le BIM et le suivi GPS restent à développer. La fiche complète d’un chantier est stockée sous forme de document JSONB versionné. Sa séparation en tables métier est une évolution du modèle de données.

## Démonstration locale

Depuis ce dossier, exécuter `python3 -m http.server 8080 --directory public`, puis ouvrir <http://localhost:8080>. Les fonctions locales sont accessibles dès l’ouverture. Pour retrouver les chantiers stockés par la version précédente, utiliser la même origine que celle qui détient ces données. Un changement de domaine ou de port change l’espace de stockage du navigateur. Le fichier JSON exporté par la version précédente peut être restauré en mode local depuis **Rapports**. La restauration remplace les données locales après confirmation.

## Mise en service cloud

1. Choisir un projet Supabase dédié. Activer la connexion par e-mail et mot de passe et configurer l’URL du site pour la confirmation d’inscription.
2. Exécuter `supabase/001_chantier360.sql` une fois dans l’éditeur SQL. Sur un environnement de recette, exécuter ensuite `supabase/002_verification.sql`. Le schéma interne doit rester hors de la liste des schémas exposés par la Data API. Les appels de l’application utilisent les fonctions du schéma public.
3. Dans `public/config.js`, saisir l’URL HTTPS du projet et sa clé publique `sb_publishable_…`. Les clés secrètes restent dans Supabase.
4. Importer la racine de ce dossier dans Vercel avec le fichier `vercel.json`, qui publie le répertoire `public`. L’application repose sur HTML et JavaScript sans étape de compilation.
5. Créer le premier compte, confirmer son adresse, se connecter et créer le premier espace entreprise. Valider les droits avec un deuxième compte. Pour migrer un chantier local, sélectionner l’entreprise de destination puis **Copier un chantier local**.

Les modifications partagées sont visibles après actualisation. La session cloud est conservée en mémoire pendant l’ouverture de la page. Un rechargement complet demande une nouvelle connexion. Le mode local et le mode partagé disposent d’enregistrements distincts.

## Planning des travaux

La date de début est facultative. Une tâche existante avec une échéance et sans date de début apparaît comme un jalon. Le planning permet de filtrer les travaux par zone ou par échéance. Le bouton **Voir en 3D** ouvre la zone de la tâche. Les lecteurs peuvent consulter le planning, et les éditeurs modifient les dates dans le module **Travaux**.

## Personnaliser la maquette

Dans **Vue 3D**, **＋ Zone** crée une zone utilisable dans les tâches, les engins et le planning. Sélectionner une zone, puis **Modifier la zone** pour ajuster son nom, sa position et sa représentation. Un renommage met à jour les rattachements des tâches et engins existants. Les coordonnées sont relatives au centre de la maquette. Plusieurs zones peuvent se recouvrir. Les formes proposées sont des représentations génériques.

## Journal de chantier

L’onglet **Journal** conserve les comptes rendus datés par zone. L’effectif, la météo, les travaux, les incidents et les actions restent dans la sauvegarde du chantier. Les filtres de zone et de période s’appliquent aux résultats affichés et au CSV. Depuis une zone sélectionnée en 3D, le bouton **Journal de la zone** ouvre la liste correspondante. En mode partagé, le lecteur consulte et exporte, tandis que l’éditeur peut aussi saisir et modifier les comptes rendus.

## Suivi des actions

Utiliser **＋ Action** sur un compte rendu pour assigner une action à un responsable avec une date limite. **Suivi** ouvre les actions rattachées à ce compte rendu. L’onglet **Actions** permet de filtrer les actions ouvertes, en retard ou clôturées et d’exporter le résultat courant en CSV. La clôture exige un résultat ou une référence de preuve saisie en texte.

## Tableau de bord

L’onglet **Tableau de bord** réunit les travaux validés, les contrôles en attente, les actions ouvertes, les comptes rendus et les échéances dépassées. Le filtre par zone s’applique au suivi opérationnel. Le budget affiché correspond au chantier entier. L’avancement d’une zone est la moyenne simple des pourcentages saisis dans ses tâches. Le bouton **Voir en 3D** sélectionne la zone dans la maquette. **Imprimer / PDF** permet de conserver la synthèse affichée.

## Photos du journal

Chaque compte rendu peut contenir une photo JPEG, PNG ou WebP et une légende. Enregistrer le compte rendu, puis sélectionner **＋ Photo**. La photo est redimensionnée et compressée dans le navigateur. Elle figure dans le rapport imprimé et dans la sauvegarde JSON. Le CSV contient les champs textuels du journal. La taille des fichiers d’origine est limitée à 15 Mo et la capacité totale des photos dépend du volume du chantier enregistré.

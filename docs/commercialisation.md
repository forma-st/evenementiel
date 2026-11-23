# Rendre l'application commercialisable (étude, novembre 2026)

Décision : **option A** (une installation par client) le jour où des collègues veulent tester ; pour l'instant, usage interne à deux associés.

## Option A : une installation par client
- Un projet Vercel + une base Neon (région Europe) par client, déployés depuis ce même dépôt.
- À prévoir : un script « nouvelle installation » (création du projet, variables d'environnement, migration, compte admin) et un **assistant de démarrage** par métier (DJ, photo, location : catalogue et parc préremplis, suppression des données de démo).
- Mises à jour : un `git push` met à jour toutes les installations reliées au dépôt.

## Option B (plus tard) : une seule application, plusieurs entreprises
- Modèle « Organisation » et identifiant d'organisation sur ~45 tables, filtrage de chaque requête (extension Prisma ou sécurité par ligne PostgreSQL).
- Inscription en libre-service, abonnement Stripe Billing, limites par formule, sous-domaine par client.

## Dans tous les cas
- Stripe Connect : chaque client (et chaque associé) encaisse sur son propre compte Stripe.
- Domaine d'envoi d'e-mails par client (Resend), plateforme agréée de facture électronique de chacun.
- Juridique : CGU/CGV, contrat de traitement des données (RGPD), hébergement UE, sauvegardes, RC pro ; vendre un abonnement logiciel plutôt via une société.
- Exploitation : suivi des erreurs, statistiques d'usage, support.

## Déjà en place
- Entités de facturation par associé (`BillingEntity`) : numérotation, coordonnées, logo, comptabilité et URSSAF séparés ; prestations « en commun ».

# Vasistas

Une télé qui devient fenêtre. La webcam suit ta tête, l'image se recalcule pour ton œil, et tu peux te pencher pour voir derrière les murs. Pour Windows, à la manette Xbox ou au clavier.

![La même rue, tête à gauche puis tête à droite](docs/captures/parallaxe.jpg)

## Trois mondes

| Monde | But |
|---|---|
| Le Carrefour des neiges | Retrouver douze étoiles pour rallumer le grand sapin |
| Les Abysses de corail | Rapporter douze perles au phare englouti |
| L'Archipel des lanternes | Rendre douze flammes au cerisier géant |

## Commandes

| Manette | Clavier | Effet |
|---|---|---|
| Stick gauche | Z Q S D | Voler |
| Stick droit | Flèches | Tourner la vue |
| RT / LT | Espace / C | Monter, descendre |
| A | Maj | Accélérer |
| X | F | Montrer où chercher |
| LB / RB | - / + | Voir large, voir de près |
| Y | R | Recentrer la tête |
| Menu | Échap | Pause |

F11 quitte ou reprend le plein écran.

## Régler l'effet

1. Dans **Réglages**, donne la taille de ton écran.
2. Lance **Suivre ma tête**, puis compare la distance affichée à la vraie. Si elle est fausse, change l'angle de la webcam.
3. Assieds-toi à ta place et choisis **Je suis au centre** (ou Y en jeu).

L'effet est juste pour une seule personne à la fois. L'image de la webcam est analysée sur le PC et n'en sort jamais.

## Développer

Node 26, puis `npm install` et `npm run dev` : le jeu s'ouvre dans Chrome sur `http://localhost:1430`. `npx tauri dev` ouvre l'application (Rust requis).

| Dossier | Rôle |
|---|---|
| `src/parallax` | Suivi de la tête (MediaPipe) et projection de la fenêtre |
| `src/world` | Ce que les mondes partagent : matière peinte, reflets, collisions |
| `src/worlds` | Un dossier par monde ; `plan.ts` y place obstacles et objets, sans affichage |
| `src/game` | Manette, lanterne, objets à trouver, musique |
| `src-tauri` | L'application Windows |

`npm run check` et `npm test` vérifient le code. Fusionner un `feat:` ou un `fix:` dans `main` construit le MSI, l'essaie sous Windows et publie la version. Les jeux installés la proposent à l'accueil.

La clé qui signe les mises à jour est dans le secret `TAURI_SIGNING_PRIVATE_KEY`. **Si elle est perdue, les jeux installés ne pourront plus se mettre à jour.**

Le suivi du visage utilise [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0), l'affichage [three.js](https://threejs.org) (MIT).

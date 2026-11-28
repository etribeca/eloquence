# Eloquence

Application web (PWA) pour travailler l'articulation, le débit de parole et la structuration des idées, en jouant.
Pensée pour un iPad, utilisée seule, 100 % gratuite et sans serveur : tout reste dans le navigateur.

## Les trois modes

- **Lecture rythmée** : 12 textes originaux (shōnen, K-drama, fantasy, mystère…). Un *guide lumineux* avance au débit cible ;
  la dictée suit la lecture en direct et prévient quand on dépasse le guide. Résultats : débit (mots/min), clarté (mots compris),
  pauses, réécoute, et mots ratés à toucher pour les entendre.
- **Virelangues** : 16 virelangues, trois essais (lent, normal, rapide), notés sur la clarté.
- **Le Pitch** : un sujet, 60 s pour noter 4 mots-clés (idée, raison 1, raison 2, fin), puis ~1 min de parole.
  Les mots-clés s'allument quand ils sont dits ; bilan : idées dites et dans l'ordre, mots tics, débit.

XP, rangs, série de jours, badges et courbes de progression sont enregistrés en `localStorage`.

## Technique

Vite + React + TypeScript, sans dépendance d'exécution autre que React et deux polices embarquées.

| Fichier | Rôle |
|---|---|
| `src/lib/speech.ts` | Dictée du navigateur (Web Speech API), relance automatique, synthèse vocale |
| `src/lib/audio.ts` | Micro : niveau, détection des pauses, enregistrement pour la réécoute |
| `src/lib/text.ts`, `align.ts` | Normalisation du français, clé phonétique (homophones), alignement texte / dictée |
| `src/lib/analysis.ts` | Débit, clarté, mots tics, mots-clés, messages, XP |
| `src/data/` | Textes, virelangues, sujets de pitch |

Syntaxe des textes : `|` = souffle conseillé, `{Nom}` = mot affiché mais non noté (noms propres).

## Lancer

```bash
npm install
npm run dev      # sur le Mac : http://localhost:5173
npm run ipad     # HTTPS sur le réseau local, pour tester depuis l'iPad
npm test         # tests de l'analyse
npm run build    # version statique dans dist/
```

Sur l'iPad (même Wi-Fi) : ouvrir dans Safari l'adresse « Network » affichée par `npm run ipad`, accepter l'avertissement
de certificat, puis autoriser le micro. Safari n'accepte le micro que sur une page HTTPS.

Prérequis iPad : *Réglages › Général › Clavier › Dictée* activée.

## En ligne

L'app est publiée sur **https://etribeca.github.io/eloquence/**. Chaque `git push` sur `main` lance les tests,
reconstruit et republie le site (`.github/workflows/deploy.yml`), en une minute environ.

Sur l'iPad : ouvrir l'adresse dans Safari, puis *Partager › Sur l'écran d'accueil*. Les progrès restent dans l'iPad
(`localStorage`) et rien n'est envoyé ailleurs.

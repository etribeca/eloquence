# Eloquence

Application web (PWA) pour travailler l'articulation, le débit de parole et la structuration des idées, en jouant.
Pensée pour un iPad, utilisée seule, 100 % gratuite et sans serveur : tout reste dans le navigateur.

## Les jeux

**Lire et articuler**

- **Lecture rythmée** : 12 textes originaux (shōnen, K-drama, fantasy, mystère…). Un *guide lumineux* avance au débit cible ;
  la dictée suit la lecture en direct et prévient quand on dépasse le guide. Résultats : débit (mots/min), clarté (mots compris),
  pauses, réécoute, et mots ratés à toucher pour les entendre.
- **Vario Speed** : 8 textes découpés en passages *lent*, *normal* et *rapide*, avec des pauses dramatiques. Le guide change
  d'allure ; chaque passage est mesuré à part (débit, clarté), plus l'amplitude rapide ÷ lent. *Mode surprise* : un texte de la
  bibliothèque, vitesses tirées au sort et révélées au dernier moment.
- **Virelangues** : 16 virelangues, trois essais (lent, normal, rapide), notés sur la clarté.

**Jouer la scène**

- **Doublage** : 6 scènes à deux personnages. L'iPad joue le partenaire (synthèse vocale, ou texte seul) ; chaque réplique a un
  temps imparti et une *bande rythmo* (les mots s'allument au bon rythme). Bilan par réplique : synchro (en retard, trop rapide,
  débordé), clarté, émotion marquée ou non. *La scène montée* rejoue ta voix et celle du partenaire.
- **Cinq émotions** : une réplique dite en neutre, joie, colère, tristesse et chuchoté. Volume, hauteur et vitesse comparés à
  la voix neutre.
- **Bande-annonce** : 30 s de préparation (le héros, le problème, le suspense), 30 s de voix off.

**Parler librement**

- **Le Pitch** : un sujet, 60 s pour noter 4 mots-clés (idée, raison 1, raison 2, fin), puis ~1 min de parole.
  Les mots-clés s'allument quand ils sont dits ; bilan : idées dites et dans l'ordre, mots tics, débit.
- **Le Miroir** : parole libre de 20 s à 3 min. Deux points forts et un seul point à travailler, une frise touchable (débit
  au fil du temps, passages parlés, *tunnels* sans respirer, mots tics) pour réécouter chaque moment.
- **Une minute chrono** : 60 s sans hésitation (silence de plus de 3 s), sans répétition (même mot 3 fois) et sans sprint.
- **Mot interdit** : 3 cartes de 30 s, faire deviner un mot sans dire les mots barrés (buzz en direct) ; des indices cachés
  mesurent si la description aide à deviner.

XP, rangs, série de jours, badges et courbes de progression sont enregistrés en `localStorage`.

## Technique

Vite + React + TypeScript, sans dépendance d'exécution autre que React et deux polices embarquées.

| Fichier | Rôle |
|---|---|
| `src/lib/speech.ts` | Dictée du navigateur (Web Speech API), relance automatique, synthèse vocale |
| `src/lib/audio.ts` | Micro : niveau, détection des pauses, enregistrement pour la réécoute |
| `src/lib/text.ts`, `align.ts` | Normalisation du français, clé phonétique (homophones), alignement texte / dictée |
| `src/lib/analysis.ts` | Débit, clarté, mots tics, mots-clés, messages, XP |
| `src/lib/voice.ts` | Analyse du micro image par image : volume, voix, hauteur (YIN), tunnels, silences |
| `src/lib/games.ts` | Logique des jeux : Vario Speed, Miroir, Doublage, émotions, minute, mot interdit |
| `src/lib/pacer.ts` | Guide lumineux : instant prévu de chaque mot |
| `src/data/` | Textes, textes Vario, scènes, cartes, sujets, répliques |

Syntaxe des textes : `|` = souffle conseillé, `{Nom}` = mot affiché mais non noté (noms propres).

La dictée renvoie ses mots avec environ une seconde de retard : les durées (passages Vario, débit du Miroir) sont calculées
par différences, où ce retard s'annule. Le micro mesure à part la voix, les silences et la hauteur ; pour les jeux d'émotion
et le Doublage, il est ouvert sans gain automatique pour que chuchoter ou crier reste mesurable.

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

# Résidanat Pharmacie

Site de révision : cours en PDF, 20 QCM par cours, flashcards illustrées planifiées par FSRS-7, examens blancs.
Aucune installation : c'est un site statique, et la progression reste dans le navigateur.

## Ajouter un cours

1. Déposer le PDF dans `cours/<id>.pdf`.
2. Écrire `content/<id>.txt` (20 QCM à 5 propositions et des flashcards). Le format est décrit en tête de `tools/build.py`.
3. Ajouter le cours à `content/courses.json`, à sa place dans le parcours.
4. Mettre les images dans `img/` et leurs crédits dans `content/images.json`.
5. Lancer `python tools/build.py --strict`, qui vérifie le contenu et régénère `data.json`.

## Vérifier l'algorithme

`python tools/test_fsrs.py chemin/fsrs_v7.py` compare `assets/fsrs.js` à l'implémentation de référence
([srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)). Il faut Node et PyTorch.

## Droits

Les cours appartiennent à leurs auteurs. Les images de Wikimedia Commons sont créditées dans la page « Sources et crédits ».
Lecteur : PDF.js (Apache 2.0). Polices : Bricolage Grotesque et Atkinson Hyperlegible (OFL).

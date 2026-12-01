# Les arbres — herbier illustré

Un catalogue en français qui présente des arbres par ordre alphabétique, avec leur nom latin, une image et quelques informations botaniques. Les photos sont récupérées individuellement depuis Wikipédia lorsque l’article correspondant possède une vignette.

## Utilisation

Ouvrir `index.html` dans un navigateur, ou activer GitHub Pages dans les paramètres du dépôt en choisissant la branche `main` et le dossier `/ (root)`. Le catalogue comprend actuellement une sélection de 24 espèces ; la recherche accepte les noms français, latins et les informations descriptives, et les boutons alphabétiques filtrent les fiches.

Une image spécifique est demandée pour chaque espèce via l’API REST Wikipédia. Cette méthode évite l’image générique de forêt utilisée précédemment. Wikipédia est consultée d’abord en français, puis en anglais selon le nom latin si aucune vignette n’est disponible. Une connexion Internet est nécessaire.

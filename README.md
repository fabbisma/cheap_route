# Route Optimizer Web

Déploiement simple sur Vercel.

1. Crée un dépôt GitHub et mets-y ces fichiers.
2. Sur Vercel, importe le dépôt.
3. Dans Settings > Environment Variables, ajoute :
   HERE_API_KEY = ta clé HERE
4. Déploie.
5. Ouvre l'URL Vercel depuis Safari sur iPhone.

La clé HERE reste côté serveur et n'est pas intégrée dans le HTML.

Cette première version :
- compare routes rapides + alternatives ;
- compare aussi des routes évitant les péages ;
- calcule carburant + péages ;
- garde la frontière de Pareto coût ↔ temps ;
- fournit un curseur du moins cher au plus rapide.

Étape suivante : générer davantage de variantes en forçant des sorties/reprises d'autoroute.

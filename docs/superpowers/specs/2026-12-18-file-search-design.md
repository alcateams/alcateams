# Recherche de fichiers (design)

Taille : projet (index de recherche + nouvel endpoint + onglet front).

## Intention
Les membres n'arrivent pas à retrouver un fichier que quelqu'un a partagé plus tôt. Aujourd'hui, la recherche (`/search`, US-081) n'indexe que le texte, les tags et le pseudo de l'auteur : le nom d'un fichier joint (US-053) n'est pas cherchable, et un message qui ne contient qu'un fichier est introuvable.

## Objectifs
- Retrouver un fichier par son **nom** et filtrer par **type** (image, PDF, document, tableur, autre).
- Un onglet **Fichiers** sur `/search`, à côté de l'onglet **Messages** existant, qui ne liste que des fichiers, avec un bouton de téléchargement direct.
- Ne montrer que les fichiers des **canaux que l'utilisateur a rejoints** : chaque fichier listé est téléchargeable.

## Hors périmètre
- Recherche dans le contenu des fichiers (extraction de texte PDF/Office).
- Miniatures d'images dans les résultats.
- Changer les règles d'accès de l'onglet Messages (il reste filtré par communauté, comme aujourd'hui).
- Supprimer ou gérer des fichiers.

## Anti-objectifs
- Lister un fichier que l'utilisateur ne peut pas télécharger (canal non rejoint, message d'un autre canal).
- Dégrader la recherche de messages existante.

## Contraintes
- Le contenu des fichiers vit dans Rainbow ; on ne garde que `attachmentFileId`, `attachmentName`, `attachmentSize`, `attachmentMimeType` sur `Message`.
- Le téléchargement existe déjà : `GET /communities/:id/subgroups/:subGroupId/messages/:messageId/attachment` (`DownloadAttachmentUseCase`), réservé aux membres du canal (`loadSubGroupForMember`). Côté front : `downloadAttachment(communityId, subGroupId, message)` dans `features/communities/api/channel-messages.ts`.
- Meilisearch : un seul index de messages (`MESSAGES_INDEX`), réglages dans `INDEX_SETTINGS` (`meilisearch-message-indexer.adapter.ts`).

## Approches considérées
- **A** : ajouter le nom et le type des fichiers à la recherche de messages existante, avec un filtre « Type ». Le plus petit changement, mais fichiers et messages restent mélangés dans une seule liste.
- **B (choisie par l'utilisateur)** : un onglet **Fichiers** dédié sur `/search`, appuyé sur le même index. Les fichiers sont visibles directement, sans réglage de filtre, au prix d'une seconde liste de résultats et d'un téléchargement depuis la recherche.
- **C** : une liste de fichiers par canal, cherchée en SQL (`ILIKE`). Écartée : ne retrouve pas un fichier quand on ne sait plus dans quelle communauté il a été partagé, ce qui est justement le problème.

**Accès (décidé par l'utilisateur)** : l'onglet Fichiers ne montre que les fichiers des canaux rejoints. Il ne montre pas ceux des autres canaux de la communauté avec un « rejoindre pour télécharger ».

## Design

### Index (backend)
- `IndexedMessage` (`message-indexer.port.ts`) n'omet plus `attachment`.
- `MessageDocument` gagne :
  - `attachmentName: string | null` (cherchable) ;
  - `attachmentCategory: "image" | "pdf" | "document" | "spreadsheet" | "other" | null` (filtrable) ;
  - `hasAttachment: boolean` (filtrable) ;
  - `attachmentSize: number | null`, `attachmentMimeType: string | null` (affichage).
- `INDEX_SETTINGS` : `attachmentName` ajouté à `searchableAttributes` **en dernier**. `hasAttachment` et `attachmentCategory` sont ajoutés à `filterableAttributes`.
- **Onglet Messages inchangé** (*choix de l'assistant*). La recherche de messages passe désormais `attributesToSearchOn: ["text", "tags", "authorPseudo"]` : les noms de fichiers ne sont cherchables que depuis l'onglet Fichiers. Sinon, l'onglet Messages, filtré par communauté, révélerait les noms de fichiers des canaux non rejoints. Il afficherait aussi des messages réduits à un fichier, avec un extrait vide.
- La catégorie est déduite du type MIME par une fonction pure du domaine : `image/*` donne image, `application/pdf` donne PDF, les types Word/ODT/RTF/texte donnent document, Excel/ODS/CSV donnent tableur, le reste donne autre. Elle est testée unitairement.
- Tous les appelants de l'indexeur passent la pièce jointe : `send-message`, `pin-message`, `reindex-messages.ts` et les tags si ce cas réindexe.
- **Déploiement** : lancer `pnpm search:reindex` une fois. Avant cela, les anciens documents n'ont pas `hasAttachment` et n'apparaissent pas dans l'onglet Fichiers.

### Endpoint `GET /api/search/files`
- Paramètres :
  - `q` : optionnel, max 200 caractères. Vide, il liste les fichiers les plus récents (*choix de l'assistant* : permet de parcourir « ce qui a été partagé dernièrement » sans se souvenir d'un mot) ;
  - `communityId?`, `subGroupId?` (requiert `communityId`) ;
  - `type?` (une catégorie) ;
  - `sort` : `relevance | recent`. Défaut `relevance` avec `q`, toujours `recent` sans `q` ;
  - `limit`, `offset` : mêmes bornes que les messages.
- Nouveau `SearchFilesUseCase`. Il charge les communautés de l'utilisateur, comme `SearchMessagesUseCase.loadScope`, puis les ids des canaux rejoints via `listJoinedSubGroupIds`. Le filtre Meilisearch est `hasAttachment = true AND subGroupId IN [canaux rejoints]`, plus le type et le canal demandés. Aucun canal rejoint : réponse vide sans appeler Meilisearch.
- Erreurs de portée (*choix de l'assistant*) : on réutilise le comportement de `SearchMessagesUseCase.loadScope` et `loadCommunityForMember`.
  - Une communauté dont l'utilisateur n'est pas membre et un canal inconnu donnent les mêmes erreurs qu'aujourd'hui.
  - Un canal existant mais non rejoint donne une liste vide, sans erreur, parce qu'il est absent du filtre.
- Port de recherche : une méthode ou un port voisin de `MessageSearchPort` qui accepte `subGroupIds` et les filtres de fichier, et qui renvoie pour chaque hit `attachment { name (surligné), mimeType, size, category }`, plus l'auteur, le canal, la communauté et la date. Il n'y a pas de FAQ dans cette réponse.
- La recherche porte sur le nom du fichier **et** le texte du message (« voici le budget » + `v3.xlsx`). Le nom est surligné dans le résultat.
- Le moteur indisponible donne 503, comme les messages.

### Front (`features/search`)
- Route `/search` : nouveau paramètre `tab: 'messages' | 'files'` (défaut `messages`) et `type` (catégorie). Les filtres `q`, `community`, `channel` et `sort` restent partagés entre onglets.
- Composant `Tabs` existant : onglets « Messages » et « Fichiers ».
- Onglet Fichiers :
  - le sélecteur de canal ne liste que les canaux rejoints. *Choix de l'assistant* : `GET /api/communities/me` (`useMyCommunities`) gagne `joined` sur chaque sous-groupe, comme `GET /communities/:id`. Cette réponse sert aussi à la barre latérale et au menu de commandes, mais le champ est seulement ajouté et ne casse rien ;
  - un sélecteur « Type » est ajouté : Tous, Images, PDF, Documents, Tableurs, Autres ;
  - sans `q`, l'onglet affiche les fichiers récents au lieu de « Saisissez un mot… ».
- Hook `useSearchFiles` sur le modèle de `useSearchMessages`. Il est actif même avec `q` vide sur l'onglet Fichiers.
- Ligne de résultat :

```
[icône type]  budget-2026-v3.xlsx            48 Ko   [Télécharger]
              Alice · Asso Vélo › # trésorerie · 12 déc. 2026 à 14:02
```

  - Le nom est surligné quand il correspond. « Asso Vélo › # trésorerie » renvoie au canal.
  - « Télécharger » appelle `downloadAttachment` existant ; les erreurs passent par `handleServerError`.
  - La taille est formatée avec `formatFileSize`.

### Tests
- Mapping MIME vers catégorie.
- `toMessageDocument` avec et sans pièce jointe.
- `SearchFilesUseCase` : filtre restreint aux canaux rejoints, canal non rejoint, aucun canal rejoint, `q` vide qui force le tri récent.
- DTO : `q` optionnel, `type` invalide refusé, `subGroupId` sans `communityId`.

## Laissé au builder
- Les noms exacts (port, use case, composants) et la liste précise des types MIME par catégorie.
- Le regroupement de `listJoinedSubGroupIds` en une seule requête si l'appel par communauté est lent. Un nouvel appel de repository est acceptable.
- L'icône par catégorie (lucide).
- La mise en page mobile des lignes.

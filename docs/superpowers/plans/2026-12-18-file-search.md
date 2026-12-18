# Recherche de fichiers — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un onglet « Fichiers » sur `/search` qui retrouve, par nom et par type, les fichiers joints aux messages des canaux que l'utilisateur a rejoints, avec téléchargement direct.

**Architecture:** On enrichit les documents de l'index Meilisearch des messages avec les métadonnées de la pièce jointe. Un nouveau port `FileSearchPort` (adapter Meilisearch sur le même index) alimente `SearchFilesUseCase`, exposé en `GET /api/search/files`. Le use case filtre sur les canaux rejoints. Côté front, `/search` gagne des onglets, un hook `useSearchFiles` et une liste de fichiers qui réutilise `downloadAttachment`.

**Tech Stack:** Express + Prisma + zod + vitest (backend), Meilisearch REST, React + TanStack Router/Query + shadcn `Tabs` (frontend).

**Spec:** `docs/superpowers/specs/2026-12-18-file-search-design.md`

## Global Constraints

- Les textes visibles et les messages d'erreur sont en français, comme le reste de l'app.
- Seuls les fichiers des **canaux rejoints** sont listés : le filtre `subGroupId IN [...]` est construit côté backend depuis la base, jamais depuis la requête du client.
- L'onglet Messages ne change pas de comportement : les noms de fichiers n'y sont pas cherchables.
- `attachmentName` est ajouté **en dernier** dans `searchableAttributes`.
- Catégories : `"image" | "pdf" | "document" | "spreadsheet" | "other"`.
- `q` : 0 à 200 caractères sur `/search/files`. Sans `q`, le tri est forcé à `recent`.
- `limit` 1–50 (défaut 20), `offset` 0–1000 : mêmes bornes que `/search/messages`.
- Moteur indisponible : 503. Communauté ou canal inconnu : 404. Communauté non membre : 403. Canal existant mais non rejoint : 200 avec une liste vide.
- Déploiement : `pnpm search:reindex` une fois, à noter dans la description de la PR.

## Review Focus

1. **Un message ancien, indexé avant ce changement, n'a pas `hasAttachment`.** Le filtre `hasAttachment = true` l'exclut sans erreur, jusqu'au reindex. Test dans la Task 2 : le filtre contient bien `hasAttachment = true`.
2. **Un utilisateur sans aucun canal rejoint.** La réponse est vide et Meilisearch n'est pas appelé, car un `IN []` serait rejeté ou ne filtrerait rien. Test dans la Task 4.
3. **Un `subGroupId` envoyé par le client mais non rejoint.** Il ne doit jamais élargir le filtre. Test dans la Task 4 : le port n'est pas appelé et la réponse est vide.
4. **Un nom de fichier avec des guillemets ou un id avec `"`.** Toute valeur est quotée via `JSON.stringify`, comme `buildFilter`. Test dans la Task 2, avec un id contenant `"`.
5. **La version de Meilisearch.** `attributesToSearchOn` demande Meilisearch ≥ 1.3. Vérifier la version déployée dans la Task 1 et le noter dans la PR. Si elle est plus ancienne, arrêter et le signaler.

---

### Task 1: Pièces jointes dans l'index des messages

**Files:**
- Create: `backend/src/modules/community/domain/attachment-category.ts`, `backend/src/modules/community/domain/attachment-category.test.ts`
- Modify: `backend/src/modules/community/provider/message-indexer.port.ts`, `meilisearch-message-indexer.adapter.ts` (`INDEX_SETTINGS`, `MessageDocument`, `toMessageDocument`), `meilisearch-message-search.adapter.ts` (body de la recherche), `backend/src/scripts/reindex-messages.ts`
- Test: `meilisearch-message-indexer.adapter.test.ts`, `meilisearch-message-search.adapter.test.ts`

**Interfaces:**
- Produces:
  - `type AttachmentCategory = "image" | "pdf" | "document" | "spreadsheet" | "other"` ;
  - `ATTACHMENT_CATEGORIES: readonly AttachmentCategory[]` ;
  - `attachmentCategory(mimeType: string): AttachmentCategory` ;
  - `MessageDocument` gagne `attachmentName: string | null`, `attachmentCategory: AttachmentCategory | null`, `attachmentSize: number | null`, `attachmentMimeType: string | null` et `hasAttachment: boolean` ;
  - `IndexedMessage = MessageProps & { communityId: string }`, désormais avec `attachment`.

- [ ] **Step 1: Write the failing tests**
  - `attachment-category.test.ts` : `it.each` sur `image/png`, `image/svg+xml` → `"image"` ; `application/pdf` → `"pdf"` ; `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/msword`, `application/vnd.oasis.opendocument.text`, `text/plain` → `"document"` ; `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `text/csv` → `"spreadsheet"` ; `application/zip`, `application/octet-stream` → `"other"`. Les majuscules sont ignorées : `IMAGE/PNG` → `"image"`.
  - Indexer : `it("indexes the attachment's name and category")`. Avec `attachment: { fileId: "f1", name: "budget.xlsx", size: 2048, mimeType: "application/vnd.ms-excel" }`, le document envoyé contient `attachmentName: "budget.xlsx"`, `attachmentCategory: "spreadsheet"`, `attachmentSize: 2048`, `attachmentMimeType: "application/vnd.ms-excel"`, `hasAttachment: true`, et **pas** de `fileId`. Sans pièce jointe : les quatre champs à `null` et `hasAttachment: false`.
  - Indexer : la requête PATCH des réglages a `searchableAttributes: ["text", "tags", "authorPseudo", "attachmentName"]`, et `filterableAttributes` contient `"hasAttachment"` et `"attachmentCategory"`.
  - Search adapter : le body de la recherche de messages contient `attributesToSearchOn: ["text", "tags", "authorPseudo"]`.

- [ ] **Step 2: Run** `cd backend && pnpm test src/modules/community` — FAIL : module `attachment-category` introuvable, champs manquants.

- [ ] **Step 3: Implement**
  - `attachmentCategory` : comparaison sur le type MIME en minuscules, sans paramètres (`; charset=…`).
  - Dans `IndexedMessage`, retirer l'`Omit<…, "attachment">` et mettre à jour son commentaire.
  - `send-message` et `pin-message` passent déjà un `MessageProps` complet : rien à changer, il suffit de le vérifier.
  - Dans `reindex-messages.ts`, ajouter `attachment` au mapping, comme `toProps` dans `message.repository.ts` (`attachmentFileId` → objet, sinon `null`).

- [ ] **Step 4: Run** `pnpm test src/modules/community && pnpm typecheck` — PASS.

- [ ] **Step 5: Check Meilisearch version.** Lancer `curl -s -H "Authorization: Bearer $MEILISEARCH_API_KEY" $MEILISEARCH_HOST/version`, ou lire l'image du compose. La version doit être ≥ 1.3. Sinon, stop et le signaler.

- [ ] **Step 6: Commit** `feat(search): indexer les pièces jointes des messages`

### Task 2: Port et adapter de recherche de fichiers

**Files:**
- Create: `backend/src/modules/community/provider/file-search.port.ts`, `meilisearch-file-search.adapter.ts`, `meilisearch-file-search.adapter.test.ts`, `unavailable-file-search.adapter.ts`
- Modify: `provider/search-engine.ts` (`createFileSearch()`), `testing/test-doubles.ts` (`makeFileSearch()`)

**Interfaces:**
- Consumes : `AttachmentCategory` et `MessagesIndexSetup` (Task 1) ; `toSnippet`, `HIGHLIGHT_START` et `HIGHLIGHT_END` de `meilisearch-message-search.adapter.ts` ; `MessageSearchUnavailableError`.
- Produces :

```ts
export interface FileSearchQuery {
  query: string;              // "" = tous les fichiers
  subGroupIds: string[];      // non vide
  category?: AttachmentCategory;
  sort: MessageSearchSort;
  limit: number;
  offset: number;
}
export interface FileSearchHit {
  id: string; communityId: string; subGroupId: string;
  authorId: string; authorPseudo: string; createdAt: Date;
  attachment: { name: SnippetPart[]; mimeType: string; size: number; category: AttachmentCategory };
}
export interface FileSearchResult { hits: FileSearchHit[]; total: number }
export interface FileSearchPort { search(query: FileSearchQuery): Promise<FileSearchResult> }
```

- [ ] **Step 1: Write the failing tests** (style de `meilisearch-message-search.adapter.test.ts`, avec `stubFetch`) :
  - `it("filters on files of the given channels")` : avec `subGroupIds: ["s1", 's"2']` et `category: "pdf"`, le body contient `filter: ["hasAttachment = true", 'subGroupId IN ["s1", "s\\"2"]', 'attachmentCategory = "pdf"']`, `attributesToSearchOn: ["attachmentName", "text"]`, `attributesToHighlight: ["attachmentName"]`, sans `attributesToCrop`.
  - `it("sorts by date when asked")` : `sort: "recent"` donne `sort: ["createdAt:desc"]`. Avec `relevance`, il n'y a pas de clé `sort`.
  - `it("maps hits with the highlighted file name")` : le hit `_formatted.attachmentName: "budget.xlsx"` donne `attachment.name` égal à `[{text:"budget",highlighted:true},{text:".xlsx",highlighted:false}]`, et `createdAt` est une `Date`.
  - `it("reports an engine failure as unavailable")` : une réponse 500 lève `MessageSearchUnavailableError`.

- [ ] **Step 2: Run** `pnpm test meilisearch-file-search` — FAIL.

- [ ] **Step 3: Implement** `MeilisearchFileSearch implements FileSearchPort`. Même structure que `MeilisearchMessageSearch` : setup via `MessagesIndexSetup`, et requête `POST /indexes/${MESSAGES_INDEX}/search` avec `q: query.query`. `UnavailableFileSearch` lève `MessageSearchUnavailableError`. `createFileSearch()` suit `createMessageSearch()`. `makeFileSearch()` renvoie `{ hits: [], total: 0 }` par défaut.

- [ ] **Step 4: Run** `pnpm test src/modules/community/provider && pnpm typecheck` — PASS.

- [ ] **Step 5: Commit** `feat(search): port de recherche de fichiers`

### Task 3: `joined` sur `GET /communities/me`

**Files:**
- Modify: `database/community.repository.port.ts`, `database/community.repository.ts`, `testing/test-doubles.ts`, `queries/list-my-communities/list-my-communities.use-case.ts`, `community.response.ts` (`CommunityWithRoleResponse`, `toCommunityWithRoleResponse`)
- Test: `list-my-communities.use-case.test.ts`, plus un test repository s'il en existe un pour `listJoinedSubGroupIds` (`grep -rn listJoinedSubGroupIds backend/src --include=*.test.ts`)

**Interfaces:**
- Produces :
  - `CommunityRepositoryPort.listJoinedSubGroupIdsForUser(userId: string): Promise<string[]>`, qui donne les ids de tous les sous-groupes rejoints, toutes communautés confondues ;
  - `MyCommunity` gagne `joinedSubGroupIds: string[]` ;
  - `CommunityWithRoleResponse.subGroups: (SubGroupResponse & { joined: boolean })[]`.

- [ ] **Step 1: Write the failing test** `it("marks the channels the user joined")`. Le double renvoie `["sub-1"]`. `result[0].joinedSubGroupIds` vaut `["sub-1"]` et le use case n'appelle `listJoinedSubGroupIdsForUser("u1")` qu'**une** fois, quel que soit le nombre de communautés. Ajouter aussi une assertion sur `toCommunityWithRoleResponse` : `subGroups[i].joined` vaut `true` pour `sub-1` et `false` pour les autres.

- [ ] **Step 2: Run** `pnpm test list-my-communities` — FAIL.

- [ ] **Step 3: Implement**
  - Repository : `subGroupMember.findMany({ where: { userId }, select: { subGroupId: true } })`.
  - Use case : appeler la méthode dans le `Promise.all` existant et filtrer les ids par communauté avant de les attacher à chaque entrée.
  - Response : même mapping que `toCommunityDetailsResponse`.

- [ ] **Step 4: Run** `pnpm test && pnpm typecheck` — PASS.

- [ ] **Step 5: Commit** `feat(communities): exposer les canaux rejoints dans /communities/me`

### Task 4: `SearchFilesUseCase` et `GET /api/search/files`

**Files:**
- Create: `backend/src/modules/community/queries/search-files/search-files.use-case.ts`, `.use-case.test.ts`, `.request.dto.ts`, `.request.dto.test.ts`, `.http.controller.ts`
- Modify: `community.router.ts` (`searchRouter.get("/files", requireAuth(identityProvider), searchFilesHandler)`), `community.response.ts` (`FileSearchPageResponse`, `toFileSearchPageResponse`)

**Interfaces:**
- Consumes : `FileSearchPort` (Task 2), `listJoinedSubGroupIdsForUser` (Task 3), `loadCommunityForMember`, `CommunityRepositoryPort.listForUser`.
- Produces :
  - `searchFilesDto`. Il reprend `searchMessagesDto` avec ces différences : `q: z.string().trim().max(200).default("")` et `type: z.enum(ATTACHMENT_CATEGORIES).optional()`. Le `refine` sur `subGroupId` est gardé.
  - `SearchFilesUseCase.execute(input: { userId; q; communityId?; subGroupId?; type?; sort; limit; offset }): Promise<FileSearchPage>`.
  - `FileSearchPage = { results: (FileSearchHit & { communityName; subGroupName })[]; total; nextOffset: number | null }`.
  - Réponse HTTP : `{ results: { id, file: { name: SnippetPart[], mimeType, size, category }, author: { id, pseudo }, community: { id, name }, subGroup: { id, name }, createdAt: string }[], total, nextOffset }`.

- [ ] **Step 1: Write the failing tests** (style de `search-messages.use-case.test.ts`)
  - `it("searches only the channels the user joined")` : les communautés `[chess, go]` et les canaux rejoints `["sub-1", "general", "x-other"]` donnent un port appelé avec `subGroupIds` limités aux canaux de ces communautés, `["sub-1", "general"]`. Les résultats ont `communityName` et `subGroupName`.
  - `it("narrows to a joined channel")` : avec `communityId: "community-1"` et `subGroupId: "sub-1"` rejoint, le port reçoit `subGroupIds: ["sub-1"]`.
  - `it("returns nothing for a channel the user hasn't joined")` : un `subGroupId` existant mais non rejoint donne `{ results: [], total: 0, nextOffset: null }`, et `search` n'est pas appelé.
  - `it("returns nothing when the user joined no channel")` : même résultat, et le port n'est pas appelé.
  - `it("lists the most recent files without a query")` : avec `q: ""` et `sort: "relevance"`, le port reçoit `sort: "recent"` et `query: ""`.
  - `it("rejects an unknown channel")` : `SubGroupNotFoundError`. `it("rejects a community the user isn't in")` : `NotCommunityMemberError`.
  - `it("passes the file type")` : `type: "pdf"` donne `category: "pdf"`.
  - `it("drops hits whose channel is gone")`, comme pour les messages.
  - DTO : `q` absent donne `""` ; `type: "video"` est refusé ; `subGroupId` sans `communityId` est refusé ; un `q` de 201 caractères est refusé.

- [ ] **Step 2: Run** `pnpm test search-files` — FAIL.

- [ ] **Step 3: Implement**
  - Use case : reprendre la logique de `loadScope` de `SearchMessagesUseCase`. La dupliquer est acceptable : les deux divergeront.
  - Calcul de `nextOffset` : identique à `SearchMessagesUseCase`.
  - Controller : copie de `search-messages.http.controller.ts`, avec les mêmes codes d'erreur et le préfixe de log `[search-files]`.

- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint` — PASS.

- [ ] **Step 5: Commit** `feat(search): endpoint de recherche de fichiers`

### Task 5: Onglet Fichiers dans `/search`

**Files:**
- Create: `frontend/src/features/search/api/search-files.ts`, `frontend/src/features/search/components/file-results.tsx`, `frontend/src/features/communities/attachment-category.ts` (+ `.test.ts`)
- Modify: `frontend/src/types/api.ts`, `frontend/src/routes/_authenticated/search/index.tsx`, `frontend/src/features/search/index.tsx`, `frontend/src/features/communities/api/channel-messages.ts` (signature de `downloadAttachment`)

**Interfaces:**
- Consumes : la réponse de `GET /api/search/files` (Task 4) et `subGroups[].joined` de `/communities/me` (Task 3).
- Produces :
  - types `AttachmentCategory`, `FileSearchResult` et `FileSearchPage` ;
  - `useSearchFiles(params: { q: string; communityId?: string; subGroupId?: string; type?: AttachmentCategory; sort: MessageSearchSort })`.

- [ ] **Step 1: Types.**
  - `Community.subGroups` devient `SubGroupDetails[]`. Les réponses de `create-community` et `join-community` n'ont pas `joined` : leur type reste `Omit<Community, 'subGroups'> & { subGroups: SubGroup[] }`, ou bien elles invalident la requête au lieu d'écrire le cache. Vérifier ce que fait chaque `onSuccess` avant de choisir.
  - Ajouter les types de recherche de fichiers, calqués sur la réponse de la Task 4.

- [ ] **Step 2: Labels de catégorie, test d'abord.** `attachment-category.ts` exporte `ATTACHMENT_CATEGORY_LABELS: Record<AttachmentCategory, string>` = `{ image: 'Images', pdf: 'PDF', document: 'Documents', spreadsheet: 'Tableurs', other: 'Autres' }` et une icône lucide par catégorie. Le test vérifie que les 5 catégories ont un label. Run `cd frontend && pnpm test` — FAIL, puis implémenter, puis PASS.

- [ ] **Step 3: `downloadAttachment`.** Remplacer le paramètre `message: Message` par `messageId: string, attachment: { name: string }`, et mettre à jour l'appel de `channel-thread.tsx`.

- [ ] **Step 4: Hook et route.**
  - `useSearchFiles` est calqué sur `useSearchMessages` : clé `['search', 'files', params]`, endpoint `/api/search/files`, paramètre `type`. Il est toujours `enabled` et n'a pas de `placeholderData` conditionné à `q`.
  - Route : ajouter `tab: z.enum(['messages', 'files']).optional().catch(undefined)` et `type: z.enum([...5 catégories]).optional().catch(undefined)`.

- [ ] **Step 5: UI.**
  - Dans `features/search/index.tsx`, des `Tabs` « Messages » / « Fichiers » pilotés par `tab` (navigate `replace`).
  - Le placeholder de l'input vaut « Rechercher des fichiers… » sur l'onglet Fichiers.
  - Sur l'onglet Fichiers :
    - le sélecteur de canal ne liste que `subGroups.filter(s => s.joined)` ;
    - un `channel` non rejoint est ignoré, comme un canal d'une autre communauté ;
    - un sélecteur « Type » est ajouté, avec « Tous les types » et les 5 labels. Sur l'onglet Messages, `type` reste dans l'URL mais il est ignoré.
  - `useSearchMessages` n'est actif que sur l'onglet Messages (`enabled` combiné), et `useSearchFiles` seulement sur Fichiers.
  - `file-results.tsx` :
    - états chargement, erreur (503 → « La recherche n'est pas disponible pour le moment. ») et vide (« Aucun fichier. ») ;
    - compteur « Environ N fichiers » ou « 1 fichier », et bouton « Plus de résultats » ;
    - pour chaque ligne, l'icône de la catégorie, le nom surligné (même rendu `<mark>` que `Snippet`, à extraire et partager depuis `search-results.tsx`) et `formatFileSize(size)` ;
    - un bouton « Télécharger » avec `aria-label={`Télécharger ${name}`}`, qui appelle `downloadAttachment(...).catch(handleServerError)` ;
    - une ligne secondaire « pseudo · Communauté › # canal · date », où le lien vers le canal est le même que dans `SearchResultItem`.

- [ ] **Step 6: Run** `pnpm test && pnpm lint && pnpm build` (frontend) — PASS.

- [ ] **Step 7: Manual check.** Lancer l'app avec Meilisearch, puis `pnpm search:reindex` côté backend. Sur `/search?tab=files` :
  - sans saisie, les fichiers récents s'affichent ;
  - « budget » trouve `budget.xlsx` ;
  - le type « PDF » filtre ;
  - un fichier d'un canal non rejoint n'apparaît pas ;
  - « Télécharger » récupère le fichier ;
  - l'onglet Messages ne trouve pas un message par son seul nom de fichier.

- [ ] **Step 8: Commit** `feat(search): onglet Fichiers`

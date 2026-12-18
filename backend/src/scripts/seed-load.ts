/**
 * Load-test seed: generates fake users, communities (from `seed_templates.json`), memberships and
 * up to millions of messages spread over the last 12 months, then indexes them in Meilisearch in
 * bulk. Everything it creates is prefixed `seed-load-`, so `--reset` removes exactly that (DB rows
 * and search documents) and leaves real users and other communities alone.
 *
 *   pnpm seed:load --count=1000000 --communities=40 [--users=5000] [--reset] [--skip-search-index]
 *   pnpm seed:load --reset --count=0          # only remove a previous load seed
 *
 * Rows go in through `INSERT … SELECT FROM unnest($1::text[], …)`: one statement per batch with
 * one parameter per column, close to `COPY` speed without the 65 535-parameter limit of
 * multi-row VALUES. Batches are generated while the previous ones are being written.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import pg from "pg";
import { env } from "../config/env.config";
import { meilisearchConfig } from "../config/meilisearch.config";
import { GENERAL_CHANNEL } from "../modules/community/domain/general-channel";
import {
  MESSAGES_INDEX,
  type MeilisearchConfig,
  meilisearchRequest,
} from "../modules/community/provider/meilisearch-http";
import { MeilisearchMessageIndexer } from "../modules/community/provider/meilisearch-message-indexer.adapter";
import {
  type Family,
  type Fragments,
  makeMessage,
  pick,
  weightedPicker,
  zipf,
} from "./seed-load/generate";

const PREFIX = "seed-load-";
const DAY = 86_400_000;
const NOW = Date.now();
const YEAR_AGO = NOW - 365 * DAY;
const rand = Math.random;

const { values: args } = parseArgs({
  options: {
    count: { type: "string", default: "1000000" },
    communities: { type: "string", default: "40" },
    users: { type: "string" },
    batch: { type: "string", default: "10000" },
    "search-batch": { type: "string", default: "5000" },
    concurrency: { type: "string", default: "4" },
    "skip-search-index": { type: "boolean", default: false },
    reset: { type: "boolean", default: false },
  },
});
const COUNT = Number(args.count);
const COMMUNITIES = Number(args.communities);
const USERS = Number(args.users ?? Math.min(5000, Math.max(200, Math.round(COUNT / 200))));
const BATCH = Number(args.batch);
const SEARCH_BATCH = Number(args["search-batch"]);
const CONCURRENCY = Number(args.concurrency);
for (const [name, value] of Object.entries({
  COUNT,
  COMMUNITIES,
  USERS,
  BATCH,
  SEARCH_BATCH,
  CONCURRENCY,
})) {
  if (!Number.isInteger(value) || value < (name === "COUNT" ? 0 : 1)) {
    throw new Error(`Option invalide : ${name.toLowerCase()}=${value}`);
  }
}

interface Templates {
  fragments: Fragments;
  families: Record<string, Family>;
  communities: {
    name: string;
    description: string;
    visibility: "public" | "private";
    family: string;
    themes: { name: string; theme: string }[];
  }[];
}
const templates = JSON.parse(
  readFileSync(new URL("seed_templates.json", import.meta.url), "utf8"),
) as Templates;

// `timestamp` columns hold UTC (Prisma's convention): read them as such, not as local time.
pg.types.setTypeParser(1114, (value) => new Date(`${value.replace(" ", "T")}Z`));
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: CONCURRENCY + 1 });

/** ISO strings cast to `timestamp` keep their UTC wall time whatever the session time zone. */
const ts = (ms: number) => new Date(ms).toISOString();

/** Inserts column-major data, in chunks of BATCH rows. `columns` maps a column to its SQL type and values. */
async function insert(table: string, columns: Record<string, [type: string, values: unknown[]]>) {
  const entries = Object.entries(columns);
  const rows = entries[0]![1][1].length;
  const sql = `INSERT INTO "${table}" (${entries.map(([c]) => `"${c}"`).join(", ")})
    SELECT * FROM unnest(${entries.map(([, [type]], i) => `$${i + 1}::${type}[]`).join(", ")})`;
  for (let start = 0; start < rows; start += BATCH) {
    await pool.query(
      sql,
      entries.map(([, [, values]]) => values.slice(start, start + BATCH)),
    );
  }
}

// Seeded communities carry the prefix in their id, so a run that failed before writing their
// channels is still found. The channel lookup finds seeds made before ids were prefixed.
const seededCommunityIds = async () =>
  (
    await pool.query<{ id: string }>(
      `SELECT id FROM "Community" WHERE id LIKE $1
       UNION SELECT "communityId" FROM "SubGroup" WHERE "rainbowBubbleId" LIKE $1`,
      [`${PREFIX}%`],
    )
  ).rows.map((row) => row.id);

/** Waits until Meilisearch has processed every task on the messages index. */
async function waitForSearchTasks(config: MeilisearchConfig, label: string) {
  for (;;) {
    const { total } = await meilisearchRequest<{ total: number }>(
      config,
      "suivi des tâches",
      "GET",
      `/tasks?indexUids=${MESSAGES_INDEX}&statuses=enqueued,processing&limit=1`,
      undefined,
    );
    if (total === 0) return;
    process.stdout.write(`\r  ${label} : ${total} tâche(s) Meilisearch en attente…   `);
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

async function reset() {
  const ids = await seededCommunityIds();
  const started = Date.now();
  if (ids.length > 0 && meilisearchConfig && !args["skip-search-index"]) {
    await meilisearchRequest(
      meilisearchConfig,
      "suppression des documents",
      "POST",
      `/indexes/${MESSAGES_INDEX}/documents/delete`,
      { filter: `communityId IN [${ids.map((id) => `"${id}"`).join(", ")}]` },
    ).catch((error: unknown) => console.warn(`Meilisearch : ${String(error)}`));
  }
  // Messages first, in one statement: cheaper than letting the cascade do it row by row.
  const messages = await pool.query(
    `DELETE FROM "Message" WHERE "subGroupId" IN (SELECT id FROM "SubGroup" WHERE "communityId" = ANY($1))`,
    [ids],
  );
  await pool.query(`DELETE FROM "Community" WHERE id = ANY($1)`, [ids]);
  const users = await pool.query(`DELETE FROM "User" WHERE id LIKE $1`, [`${PREFIX}%`]);
  if (ids.length > 0 && meilisearchConfig && !args["skip-search-index"]) {
    await waitForSearchTasks(meilisearchConfig, "Suppression");
  }
  console.log(
    `\nReset : ${ids.length} communautés, ${messages.rowCount} messages, ${users.rowCount} utilisateurs supprimés (${seconds(Date.now() - started)}).`,
  );
}

const FIRST_NAMES =
  "Camille Léa Hugo Louis Chloé Théo Inès Jules Manon Lucas Emma Noé Zoé Raphaël Anaïs Gaël Maëlle Élise Mathis Clément Margaux Antoine Océane Bastien Romane Loïc Solène Yanis Céline François".split(
    " ",
  );
const LAST_NAMES =
  "Martin Bernard Dubois Thomas Robert Richard Petit Durand Leroy Moreau Simon Laurent Lefèvre Michel Garcia Fournier Girard Bonnet Dupont Lambert Muller Schmitt Meyer Weber".split(
    " ",
  );

function makeUsers() {
  const id: string[] = [];
  const email: string[] = [];
  const pseudo: string[] = [];
  const createdAt: number[] = [];
  for (let i = 0; i < USERS; i++) {
    id.push(`${PREFIX}user-${i}`);
    email.push(`${PREFIX}${i}@example.invalid`);
    pseudo.push(`${pick(FIRST_NAMES, rand)}${pick(LAST_NAMES, rand)}${i}`);
    // Sign-ups spread over the last 18 months.
    createdAt.push(NOW - 548 * DAY * rand());
  }
  return { id, email, pseudo, createdAt };
}

const CITIES = [
  "Strasbourg",
  "Lyon",
  "Nantes",
  "Lille",
  "Bordeaux",
  "Toulouse",
  "Rennes",
  "Marseille",
];

interface Channel {
  id: string;
  communityId: string;
  family: string;
  members: number[]; // indexes into users
  joinedAt: number[]; // same order as members
  pickMember: () => number;
}

async function seed() {
  const timings: Record<string, number> = {};
  let started = Date.now();

  if ((await seededCommunityIds()).length > 0) {
    throw new Error("Un seed de charge existe déjà : relancez avec --reset pour le remplacer.");
  }
  const realUsers = (
    await pool.query<{ id: string }>(
      `SELECT id FROM "User" WHERE id NOT LIKE $1 ORDER BY "createdAt"`,
      [`${PREFIX}%`],
    )
  ).rows.map((row) => row.id);

  // Users
  const users = makeUsers();
  await insert("User", {
    id: ["text", users.id],
    email: ["text", users.email],
    pseudo: ["text", users.pseudo],
    createdAt: ["timestamp(3)", users.createdAt.map(ts)],
    updatedAt: ["timestamp(3)", users.createdAt.map(ts)],
  });

  // Communities: the templates, then the same ones again per city if more are asked for.
  const communities = Array.from({ length: COMMUNITIES }, (_, i) => {
    const template = templates.communities[i % templates.communities.length]!;
    const round = Math.floor(i / templates.communities.length);
    return {
      ...template,
      id: `${PREFIX}${randomUUID()}`,
      name:
        round === 0
          ? template.name
          : `${template.name} — ${CITIES[(round - 1) % CITIES.length]}${round > CITIES.length ? ` ${round}` : ""}`,
      createdAt: NOW - (380 + rand() * 180) * DAY,
    };
  });
  await insert("Community", {
    id: ["text", communities.map((c) => c.id)],
    name: ["text", communities.map((c) => c.name)],
    description: ["text", communities.map((c) => c.description)],
    isPrivate: ["boolean", communities.map((c) => c.visibility === "private")],
    themeId: ["text", communities.map((c) => c.family)],
    createdAt: ["timestamp(3)", communities.map((c) => ts(c.createdAt))],
    updatedAt: ["timestamp(3)", communities.map((c) => ts(c.createdAt))],
  });

  // Memberships: popular communities draw most users (Zipf); each user joins 1 to 6 of them.
  const pickCommunity = weightedPicker(zipf(COMMUNITIES, 0.8), rand);
  const membersOf = communities.map(() => new Map<number, number>()); // user index -> joinedAt
  for (let u = 0; u < USERS; u++) {
    const wanted = 1 + Math.floor(rand() ** 2 * 6);
    for (let k = 0, joined = 0; k < wanted * 3 && joined < wanted; k++) {
      const c = pickCommunity();
      // Private communities admit fewer people.
      if (membersOf[c]!.has(u) || (communities[c]!.visibility === "private" && rand() < 0.5))
        continue;
      joined++;
      const from = Math.max(users.createdAt[u]!, communities[c]!.createdAt);
      // Most members joined soon after signing up, a few only lately.
      membersOf[c]!.set(u, from + rand() ** 3 * (NOW - from));
    }
  }
  const realJoinedAt = NOW - 30 * DAY;
  const communityMembers = {
    communityId: [] as string[],
    userId: [] as string[],
    role: [] as string[],
    joinedAt: [] as string[],
  };
  const addCommunityMember = (
    communityId: string,
    userId: string,
    role: string,
    joinedAt: number,
  ) => {
    communityMembers.communityId.push(communityId);
    communityMembers.userId.push(userId);
    communityMembers.role.push(role);
    communityMembers.joinedAt.push(ts(joinedAt));
  };
  communities.forEach((community, c) => {
    // Real accounts join every community so the demo login sees them all; the first one moderates.
    realUsers.forEach((userId, i) =>
      addCommunityMember(community.id, userId, i === 0 ? "MODERATOR" : "MEMBER", realJoinedAt),
    );
    [...membersOf[c]!].forEach(([u, joinedAt], i) =>
      addCommunityMember(
        community.id,
        users.id[u]!,
        i === 0 && realUsers.length === 0 ? "MODERATOR" : i < 2 ? "COMODERATOR" : "MEMBER",
        joinedAt,
      ),
    );
  });

  // Channels: "Général" for everyone, each thematic one joined by ~60 % of the members.
  const channels: Channel[] = [];
  const subGroups = {
    id: [] as string[],
    communityId: [] as string[],
    name: [] as string[],
    theme: [] as string[],
    themeId: [] as (string | null)[],
    kind: [] as string[],
    rainbowBubbleId: [] as string[],
    createdAt: [] as string[],
  };
  const subGroupMembers = {
    subGroupId: [] as string[],
    userId: [] as string[],
    joinedAt: [] as string[],
  };
  const channelWeights: number[] = [];
  const communityWeights = zipf(COMMUNITIES, 0.8);
  communities.forEach((community, c) => {
    const thematic = community.themes.map((t) => ({ ...t, kind: "THEMATIC" }));
    const all = [{ ...GENERAL_CHANNEL, kind: "GENERAL" }, ...thematic];
    all.forEach((channel, s) => {
      const id = randomUUID();
      subGroups.id.push(id);
      subGroups.communityId.push(community.id);
      subGroups.name.push(channel.name);
      subGroups.theme.push(channel.theme);
      subGroups.themeId.push(channel.kind === "GENERAL" ? null : community.family);
      subGroups.kind.push(channel.kind);
      subGroups.rainbowBubbleId.push(`${PREFIX}${id}`);
      subGroups.createdAt.push(ts(community.createdAt));
      const members = [...membersOf[c]!].filter((_, i) => s === 0 || i === 0 || rand() < 0.6);
      for (const userId of realUsers) {
        subGroupMembers.subGroupId.push(id);
        subGroupMembers.userId.push(userId);
        subGroupMembers.joinedAt.push(ts(realJoinedAt));
      }
      for (const [u, joinedAt] of members) {
        subGroupMembers.subGroupId.push(id);
        subGroupMembers.userId.push(users.id[u]!);
        subGroupMembers.joinedAt.push(ts(joinedAt));
      }
      if (members.length === 0) return; // nobody to write there
      channels.push({
        id,
        communityId: community.id,
        family: community.family,
        members: members.map(([u]) => u),
        joinedAt: members.map(([, at]) => at),
        // Within a channel, a few members write most messages (Zipf over a shuffled order).
        pickMember: weightedPicker(
          zipf(members.length, 1.1).sort(() => rand() - 0.5),
          rand,
        ),
      });
      // "Général" carries ~40 % of a community's volume, the thematic channels share the rest.
      channelWeights.push(
        communityWeights[c]! * (s === 0 ? 0.4 : 0.6 / thematic.length) * (0.5 + rand()),
      );
    });
  });
  await insert("SubGroup", {
    id: ["text", subGroups.id],
    communityId: ["text", subGroups.communityId],
    name: ["text", subGroups.name],
    theme: ["text", subGroups.theme],
    themeId: ["text", subGroups.themeId],
    kind: ['"SubGroupKind"', subGroups.kind],
    rainbowBubbleId: ["text", subGroups.rainbowBubbleId],
    createdAt: ["timestamp(3)", subGroups.createdAt],
    updatedAt: ["timestamp(3)", subGroups.createdAt],
  });
  await insert("CommunityMember", {
    communityId: ["text", communityMembers.communityId],
    userId: ["text", communityMembers.userId],
    role: ['"CommunityRole"', communityMembers.role],
    joinedAt: ["timestamp(3)", communityMembers.joinedAt],
  });
  await insert("SubGroupMember", {
    subGroupId: ["text", subGroupMembers.subGroupId],
    userId: ["text", subGroupMembers.userId],
    joinedAt: ["timestamp(3)", subGroupMembers.joinedAt],
  });
  if (channels.length === 0) throw new Error("Aucun membre généré : augmentez --users.");
  timings.setup = Date.now() - started;
  console.log(
    `${USERS} utilisateurs, ${communities.length} communautés (${communities.filter((c) => c.visibility === "private").length} privées), ${subGroups.id.length} canaux, ${communityMembers.userId.length} adhésions créés en ${seconds(timings.setup)}.`,
  );

  // Messages
  started = Date.now();
  const pickChannel = weightedPicker(channelWeights, rand);
  let written = 0;
  let typos = 0;
  let textBytes = 0;
  const inFlight = new Set<Promise<void>>();
  // On a failed batch, let the others settle before `pool.end()`, so only the first error shows.
  const stopWriting = async (error: unknown): Promise<never> => {
    await Promise.allSettled(inFlight);
    throw error;
  };
  for (let done = 0; done < COUNT; done += BATCH) {
    const size = Math.min(BATCH, COUNT - done);
    const batch = {
      id: [] as string[],
      subGroupId: [] as string[],
      authorId: [] as string[],
      text: [] as string[],
      createdAt: [] as string[],
      pinnedAt: [] as (string | null)[],
    };
    for (let i = 0; i < size; i++) {
      const channel = channels[pickChannel()]!;
      // Dates over the last 12 months with a gentle growth (density ∝ √age). The author is drawn
      // among the members already there; after a few misses, the date moves after their arrival.
      let at = YEAR_AGO + 365 * DAY * rand() ** (2 / 3);
      let m = channel.pickMember();
      for (let tries = 0; channel.joinedAt[m]! > at && tries < 10; tries++)
        m = channel.pickMember();
      const joinedAt = channel.joinedAt[m]!;
      if (at < joinedAt) at = joinedAt + (NOW - joinedAt) * rand();
      const message = makeMessage(templates.families[channel.family]!, templates.fragments, rand);
      if (message.typo) typos++;
      textBytes += Buffer.byteLength(message.text);
      batch.id.push(randomUUID());
      batch.subGroupId.push(channel.id);
      batch.authorId.push(users.id[channel.members[m]!]!);
      batch.text.push(message.text);
      batch.createdAt.push(ts(at));
      // ~1 message in 2000 is pinned, so every knowledge base has content.
      batch.pinnedAt.push(rand() < 0.0005 ? ts(Math.min(NOW, at + 3_600_000)) : null);
    }
    const write = insert("Message", {
      id: ["text", batch.id],
      subGroupId: ["text", batch.subGroupId],
      authorId: ["text", batch.authorId],
      text: ["text", batch.text],
      rainbowSyncStatus: ['"RainbowSyncStatus"', batch.id.map(() => "SYNCED")],
      createdAt: ["timestamp(3)", batch.createdAt],
      pinnedAt: ["timestamp(3)", batch.pinnedAt],
    }).then(() => {
      written += size;
      progress("Insertion DB", written, COUNT, started);
      inFlight.delete(write);
    });
    inFlight.add(write);
    if (inFlight.size >= CONCURRENCY) await Promise.race(inFlight).catch(stopWriting);
  }
  await Promise.all(inFlight).catch(stopWriting);
  timings.db = Date.now() - started;
  console.log();

  // Search
  let indexed = 0;
  if (meilisearchConfig && !args["skip-search-index"]) {
    started = Date.now();
    indexed = await indexMessages(
      meilisearchConfig,
      communities.map((c) => c.id),
    );
    await waitForSearchTasks(meilisearchConfig, "Indexation");
    timings.search = Date.now() - started;
    console.log();
  } else {
    console.log(
      "Indexation Meilisearch ignorée (--skip-search-index ou Meilisearch non configuré).",
    );
  }

  await report({
    communities: communities.length,
    users: USERS,
    subGroups: subGroups.id.length,
    memberships: communityMembers.userId.length,
    typos,
    textBytes,
    indexed,
    timings,
  });
}

/** Streams the seeded messages out of Postgres by id and sends them to Meilisearch in bulk. */
async function indexMessages(config: MeilisearchConfig, communityIds: string[]) {
  const indexer = new MeilisearchMessageIndexer(config);
  const started = Date.now();
  const fetchPage = (after: string) =>
    pool.query<{
      id: string;
      subGroupId: string;
      communityId: string;
      authorId: string;
      authorPseudo: string;
      text: string;
      createdAt: Date;
      pinnedAt: Date | null;
    }>(
      `SELECT m.id, m."subGroupId", sg."communityId", m."authorId", u.pseudo AS "authorPseudo",
              m.text, m."createdAt", m."pinnedAt"
       FROM "Message" m
       JOIN "SubGroup" sg ON sg.id = m."subGroupId"
       JOIN "User" u ON u.id = m."authorId"
       WHERE sg."communityId" = ANY($1) AND m.id > $2
       ORDER BY m.id LIMIT $3`,
      [communityIds, after, SEARCH_BATCH],
    );
  let sent = 0;
  let page = await fetchPage("");
  while (page.rows.length > 0) {
    const rows = page.rows;
    // Read the next page while this one uploads.
    const next = rows.length === SEARCH_BATCH ? fetchPage(rows[rows.length - 1]!.id) : null;
    await indexer.index(
      rows.map((row) => ({
        ...row,
        rainbowSyncStatus: "SYNCED" as const,
        tags: [],
        attachment: null,
      })),
    );
    sent += rows.length;
    progress("Envoi à Meilisearch", sent, COUNT, started);
    if (!next) break;
    page = await next;
  }
  console.log();
  return sent;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} Mo`;

let lastProgress = 0;
function progress(label: string, done: number, total: number, started: number) {
  if (Date.now() - lastProgress < 500 && done < total) return;
  lastProgress = Date.now();
  const elapsed = Date.now() - started;
  const rate = done / (elapsed / 1000);
  const eta = rate > 0 ? (total - done) / rate : 0;
  process.stdout.write(
    `\r  ${label} : ${done.toLocaleString("fr-FR")} / ${total.toLocaleString("fr-FR")} (${((done / total) * 100).toFixed(1)} %) · ${Math.round(rate).toLocaleString("fr-FR")} msg/s · ${seconds(elapsed)} écoulées · ETA ${seconds(eta * 1000)}   `,
  );
}

async function report(stats: {
  communities: number;
  users: number;
  subGroups: number;
  memberships: number;
  typos: number;
  textBytes: number;
  indexed: number;
  timings: Record<string, number>;
}) {
  const {
    rows: [size],
  } = await pool.query<{ table: string; indexes: string }>(
    `SELECT pg_table_size('"Message"') AS "table", pg_indexes_size('"Message"') AS "indexes"`,
  );
  let searchSize: string | null = null;
  if (meilisearchConfig && stats.indexed > 0) {
    const index = await meilisearchRequest<{
      numberOfDocuments: number;
      rawDocumentDbSize?: number;
    }>(
      meilisearchConfig,
      "statistiques",
      "GET",
      `/indexes/${MESSAGES_INDEX}/stats`,
      undefined,
    ).catch(() => null);
    const global = await meilisearchRequest<{ databaseSize: number }>(
      meilisearchConfig,
      "statistiques",
      "GET",
      "/stats",
      undefined,
    ).catch(() => null);
    if (index)
      searchSize = `${index.numberOfDocuments.toLocaleString("fr-FR")} documents dans l'index · base Meilisearch ${global ? mb(global.databaseSize) : "?"}`;
  }
  const { db = 0, search, setup = 0 } = stats.timings;
  const lines: [string, string][] = [
    ["Messages", COUNT.toLocaleString("fr-FR")],
    ["Communautés / canaux", `${stats.communities} / ${stats.subGroups}`],
    [
      "Utilisateurs / adhésions",
      `${stats.users.toLocaleString("fr-FR")} / ${stats.memberships.toLocaleString("fr-FR")}`,
    ],
    [
      "Messages avec faute ou sans accents",
      `${stats.typos.toLocaleString("fr-FR")} (${((stats.typos / Math.max(1, COUNT)) * 100).toFixed(1)} %)`,
    ],
    ["Préparation (users, communautés, adhésions)", seconds(setup)],
    [
      "Insertion DB des messages",
      `${seconds(db)} · ${Math.round(COUNT / (db / 1000)).toLocaleString("fr-FR")} msg/s`,
    ],
    [
      "Indexation Meilisearch (envoi + traitement)",
      search === undefined
        ? "ignorée"
        : `${seconds(search)} · ${Math.round(stats.indexed / (search / 1000)).toLocaleString("fr-FR")} docs/s`,
    ],
    ["Volume texte généré", mb(stats.textBytes)],
    [
      "Table Message (données / index)",
      `${mb(Number(size!.table))} / ${mb(Number(size!.indexes))}`,
    ],
    ["Recherche", searchSize ?? "—"],
  ];
  console.log("\n## Bilan du seed de charge\n\n| Mesure | Valeur |\n|---|---|");
  for (const [label, value] of lines) console.log(`| ${label} | ${value} |`);
}

try {
  if (args.reset) await reset();
  if (COUNT > 0) await seed();
} finally {
  await pool.end();
}

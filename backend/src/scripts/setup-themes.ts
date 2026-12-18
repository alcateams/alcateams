/**
 * Creates the `themes` index in Meilisearch with a local HuggingFace embedder, uploads the theme
 * taxonomy, then classifies every existing community and sub-group and stores the result, printing
 * each score to calibrate `MIN_THEME_SCORE`. Safe to rerun after editing `THEMES`. Needs a
 * self-hosted Meilisearch: the `huggingFace` embedder is not available on Meilisearch Cloud.
 * The first run downloads the model (a few minutes). Run with `pnpm search:themes`.
 */
import { meilisearchConfig } from "../config/meilisearch.config";
import { database } from "../lib/database";
import { communityThemeText, subGroupThemeText, THEMES } from "../modules/community/domain/themes";
import {
  type MeilisearchConfig,
  meilisearchRequest,
  THEMES_INDEX,
} from "../modules/community/provider/meilisearch-http";
import {
  MeilisearchThemeClassifier,
  MIN_THEME_SCORE,
  THEME_INDEX_SETTINGS,
} from "../modules/community/provider/meilisearch-theme-classifier.adapter";

const TASK_TIMEOUT_MS = 15 * 60_000;

interface EnqueuedTask {
  taskUid: number;
}
interface Task {
  status: "enqueued" | "processing" | "succeeded" | "failed" | "canceled";
  error: { message: string } | null;
}

async function run(
  config: MeilisearchConfig,
  step: string,
  method: string,
  path: string,
  body?: unknown,
) {
  const { taskUid } = await meilisearchRequest<EnqueuedTask>(config, step, method, path, body);
  const deadline = Date.now() + TASK_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const task = await meilisearchRequest<Task>(
      config,
      step,
      "GET",
      `/tasks/${taskUid}`,
      undefined,
    );
    if (task.status === "succeeded") return;
    if (task.status === "failed" || task.status === "canceled") {
      throw new Error(`${step} : ${task.error?.message ?? task.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`${step} : toujours en cours après 15 minutes (tâche ${taskUid}).`);
}

async function main() {
  if (!meilisearchConfig) {
    throw new Error("MEILISEARCH_HOST et MEILISEARCH_API_KEY doivent être définis.");
  }
  const config = meilisearchConfig;

  console.log("Configuration de l'embedder (téléchargement du modèle au premier lancement)…");
  await run(
    config,
    "configuration de l'index des thèmes",
    "PATCH",
    `/indexes/${THEMES_INDEX}/settings`,
    THEME_INDEX_SETTINGS,
  );
  // Emptied first so a theme removed from the list stops matching.
  await run(config, "vidage de l'index des thèmes", "DELETE", `/indexes/${THEMES_INDEX}/documents`);
  await run(
    config,
    "envoi des thèmes",
    "POST",
    `/indexes/${THEMES_INDEX}/documents?primaryKey=id`,
    THEMES,
  );
  console.log(`${THEMES.length} thèmes indexés. Seuil actuel : ${MIN_THEME_SCORE}\n`);

  // The first query loads the model, far slower than the 2 s allowed at community creation.
  const classifier = new MeilisearchThemeClassifier(config, 30_000);
  const classify = async (text: string) => {
    const best = await classifier.match(text);
    const themeId = best && best.score >= MIN_THEME_SCORE ? best.themeId : null;
    const label = best ? `${best.themeId} (${best.score.toFixed(3)})` : "aucun";
    return { themeId, line: themeId ? label : `${label} → non classé` };
  };

  const communities = await database.community.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      subGroups: { where: { kind: "THEMATIC" }, select: { id: true, name: true, theme: true } },
    },
  });
  for (const community of communities) {
    const result = await classify(communityThemeText(community.name, community.description));
    await database.community.update({
      where: { id: community.id },
      data: { themeId: result.themeId },
    });
    console.log(`${community.name} → ${result.line}`);
    for (const subGroup of community.subGroups) {
      const subResult = await classify(
        subGroupThemeText(community.name, subGroup.name, subGroup.theme),
      );
      await database.subGroup.update({
        where: { id: subGroup.id },
        data: { themeId: subResult.themeId },
      });
      console.log(`    ${subGroup.name} → ${subResult.line}`);
    }
  }
  console.log(`\nTerminé : ${communities.length} communautés classées.`);
}

try {
  await main();
} finally {
  await database.$disconnect();
}

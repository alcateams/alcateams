/**
 * Fixed taxonomy used to classify communities and sub-groups automatically. The descriptions are
 * what the embedding model compares against, so they list concrete words members actually use.
 * Changing this list requires rerunning `pnpm search:themes`.
 */
export const THEMES = [
  {
    id: "sport",
    label: "Sport",
    description:
      "course à pied, running, marathon, vélo, cyclisme, gravel, escalade, bloc, natation, fitness, musculation, sports collectifs, football, entraînement, compétitions",
  },
  {
    id: "plein-air",
    label: "Nature & plein air",
    description:
      "randonnée, marche, montagne, camping, bivouac, itinéraires, traces GPX, sorties en forêt, observation de la nature, oiseaux",
  },
  {
    id: "jeux",
    label: "Jeux",
    description:
      "jeux de société, échecs, tournois, jeux de rôle, jeux vidéo, cartes, puzzles, soirées jeux, parties",
  },
  {
    id: "musique",
    label: "Musique",
    description:
      "instruments, guitare, piano, chant, composition, MAO, mixage, synthés, concerts, groupes, écoute d'albums",
  },
  {
    id: "cinema",
    label: "Cinéma & séries",
    description:
      "films, séries, réalisateurs, critiques, sorties en salle, documentaires, animation, streaming",
  },
  {
    id: "lecture",
    label: "Lecture & écriture",
    description:
      "livres, romans, club de lecture, bandes dessinées, mangas, poésie, écriture, auteurs, bibliothèque",
  },
  {
    id: "arts",
    label: "Photo & arts visuels",
    description:
      "photographie, argentique, appareils, objectifs, dessin, peinture, illustration, sculpture, expositions, musées",
  },
  {
    id: "cuisine",
    label: "Cuisine",
    description:
      "recettes, cuisine du monde, pâtisserie, desserts, boulangerie, vin, restaurants, techniques culinaires, fait maison",
  },
  {
    id: "jardin",
    label: "Jardinage",
    description:
      "potager, légumes, plantes, fleurs, semis, compost, permaculture, plantes d'intérieur, balcon",
  },
  {
    id: "animaux",
    label: "Animaux",
    description:
      "chiens, chats, aquariums, poissons, aquariophilie, oiseaux de compagnie, chevaux, soins vétérinaires, adoption",
  },
  {
    id: "bricolage",
    label: "Bricolage & DIY",
    description:
      "travaux, rénovation, isolation, outils, menuiserie, électricité, réparation, couture, tricot, création manuelle, réalisations",
  },
  {
    id: "tech",
    label: "Informatique & tech",
    description:
      "programmation, développement, TypeScript, JavaScript, backend, frontend, logiciels, open source, électronique, intelligence artificielle, matériel informatique",
  },
  {
    id: "sciences",
    label: "Sciences",
    description:
      "astronomie, télescopes, étoiles, physique, biologie, chimie, mathématiques, vulgarisation scientifique, histoire",
  },
  {
    id: "langues",
    label: "Langues & apprentissage",
    description:
      "apprendre une langue, anglais, espagnol, tandem linguistique, examens, DELF, cours, méthodes, formation, études",
  },
  {
    id: "famille",
    label: "Famille & parentalité",
    description:
      "parents, enfants, école, parents d'élèves, vie scolaire, kermesse, activités pour enfants, éducation, bébé",
  },
  {
    id: "ecologie",
    label: "Écologie & vie durable",
    description:
      "zéro déchet, gaspillage alimentaire, recyclage, environnement, climat, consommation responsable, produits faits maison, sobriété",
  },
  {
    id: "pro",
    label: "Travail & entrepreneuriat",
    description:
      "entrepreneuriat, startups, incubateurs, création d'entreprise, freelance, carrière, emploi, réseau professionnel, questions juridiques",
  },
  {
    id: "voyage",
    label: "Voyages",
    description:
      "voyages, destinations, road trip, tourisme, découvertes, conseils de voyage, expatriation, culture étrangère",
  },
  {
    id: "sante",
    label: "Santé & bien-être",
    description:
      "santé, bien-être, méditation, yoga, sommeil, nutrition, santé mentale, sophrologie, prévention",
  },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

/** The theme as exposed over the API; `null` for an unknown id (e.g. a theme removed from the list). */
export function findTheme(themeId: string | null): { id: string; label: string } | null {
  const theme = THEMES.find((candidate) => candidate.id === themeId);
  return theme ? { id: theme.id, label: theme.label } : null;
}

/** What gets classified for a community. Shared by the creation and the backfill script. */
export const communityThemeText = (name: string, description: string) => `${name} : ${description}`;

/** A sub-group name alone ("Matériel") is ambiguous: the community name gives it context. */
export const subGroupThemeText = (communityName: string, name: string, theme: string) =>
  `${communityName} — ${name} : ${theme}`;

/**
 * Adds demo communities, sub-groups and messages, authored by the users already in the database.
 * Their sub-groups get fake `seed-` Rainbow bubbles: nothing is created in Rainbow, so messages
 * posted there from the app will be stored but fail to mirror (`FAILED`).
 * Each channel is then topped up to TARGET_PER_CHANNEL generated messages.
 * Rerun-safe (existing names are skipped). `pnpm seed:demo --clean` removes everything it added.
 * Run `pnpm search:reindex` afterwards to make the messages searchable.
 */
import { randomUUID } from "node:crypto";
import { GENERAL_CHANNEL } from "../modules/community/domain/general-channel";
import { database } from "../lib/database";

const BUBBLE_PREFIX = "seed-";

interface Seed {
  name: string;
  description: string;
  isPrivate?: boolean;
  /** Subjects slotted into TEMPLATES to generate the bulk of each channel's history. */
  topics: string[];
  faq: [question: string, answer: string][];
  subGroups: { name: string; theme: string; messages: string[] }[];
  general: string[];
}

type GeneratedSeed = [
  name: string,
  description: string,
  topics: string[],
  subGroups: string[][],
  isPrivate?: boolean,
];

/** Communities whose whole history is generated: no hand-written messages or FAQ. */
const GENERATED_SEEDS: Seed[] = (
  [
    [
      "Photographie argentique",
      "Pellicules, développement maison et appareils d'époque.",
      [
        "la Portra 400",
        "le développement N&B",
        "le Pentax K1000",
        "la chambre noire",
        "le scan des négatifs",
        "la HP5",
        "le moyen format",
        "le Leica M6",
        "la double exposition",
        "le grain",
        "le Rolleiflex",
        "la Cinestill",
      ],
      [
        ["Matériel", "Boîtiers et objectifs"],
        ["Labo", "Développement et tirage"],
      ],
    ],
    [
      "Jardinage urbain",
      "Potagers de balcon, compost et jardins partagés.",
      [
        "les tomates cerises",
        "le compost",
        "les semis",
        "le paillage",
        "les aromatiques",
        "les fraisiers",
        "le lombricompostage",
        "les jardinières",
        "l'arrosage",
        "les pucerons",
        "les courges",
        "le basilic",
      ],
      [
        ["Potager", "Légumes et fruits"],
        ["Astuces", "Trucs et retours d'expérience"],
      ],
    ],
    [
      "Running Strasbourg",
      "Sorties running, plans d'entraînement et courses locales.",
      [
        "le marathon de Strasbourg",
        "le fractionné",
        "la sortie longue",
        "les chaussures de trail",
        "le seuil",
        "la récupération",
        "les Vosges",
        "le 10 km",
        "la course de nuit",
        "l'échauffement",
        "les côtes",
        "le semi-marathon",
      ],
      [
        ["Entraînement", "Plans et séances"],
        ["Courses", "Inscriptions et résultats"],
      ],
    ],
    [
      "Jeux de société",
      "Soirées jeux, découvertes et règles qui fâchent.",
      [
        "Catan",
        "les jeux coopératifs",
        "Dixit",
        "les jeux de rôle",
        "Azul",
        "les jeux d'enquête",
        "Carcassonne",
        "Wingspan",
        "les jeux de cartes",
        "les extensions",
        "Codenames",
        "Terraforming Mars",
      ],
      [
        ["Soirées", "Organisation des parties"],
        ["Découvertes", "Nouveautés et coups de cœur"],
      ],
    ],
    [
      "Musique & home studio",
      "Composition, enregistrement et matériel audio.",
      [
        "Ableton",
        "la table de mixage",
        "les micros dynamiques",
        "le mixage",
        "les synthés analogiques",
        "le mastering",
        "les plugins gratuits",
        "l'interface audio",
        "le traitement acoustique",
        "la guitare",
        "les casques de monitoring",
        "la MAO",
      ],
      [
        ["Production", "Composition et mixage"],
        ["Matériel", "Micros, interfaces, synthés"],
      ],
    ],
    [
      "Cinéphiles",
      "Critiques, festivals et pépites oubliées.",
      [
        "le cinéma coréen",
        "la Nouvelle Vague",
        "les films de Miyazaki",
        "le festival de Cannes",
        "les documentaires",
        "le cinéma muet",
        "Kubrick",
        "les films d'horreur",
        "le Star de Strasbourg",
        "les courts-métrages",
        "la science-fiction",
        "Agnès Varda",
      ],
      [
        ["Critiques", "Avis sur les films vus"],
        ["Sorties", "Ce qui arrive en salle"],
      ],
    ],
    [
      "Vélo & mobilité",
      "Vélotaf, cyclotourisme et réparation.",
      [
        "le vélotaf",
        "la véloroute du Rhin",
        "les vélos cargo",
        "le changement de chambre à air",
        "les sacoches",
        "le vélo électrique",
        "l'éclairage",
        "les antivols",
        "le cyclotourisme",
        "la chaîne",
        "les pistes cyclables",
        "le gravel",
      ],
      [
        ["Balades", "Itinéraires et sorties"],
        ["Atelier", "Entretien et réparation"],
      ],
    ],
    [
      "Langues & tandem",
      "Échanges linguistiques et méthodes d'apprentissage.",
      [
        "l'allemand",
        "le japonais",
        "Anki",
        "les tandems",
        "l'espagnol",
        "la prononciation",
        "les podcasts en VO",
        "l'italien",
        "la grammaire",
        "le coréen",
        "les séries en VO",
        "le DELF",
      ],
      [
        ["Tandems", "Trouver un partenaire"],
        ["Ressources", "Applis, livres, méthodes"],
      ],
    ],
    [
      "Parents d'élèves",
      "Entraide entre parents : école, activités, organisation.",
      [
        "la rentrée",
        "les devoirs",
        "la cantine",
        "les activités du mercredi",
        "le périscolaire",
        "les sorties scolaires",
        "les fournitures",
        "le covoiturage",
        "les vacances",
        "la kermesse",
      ],
      [
        ["École", "Vie scolaire"],
        ["Activités", "Loisirs et stages"],
      ],
      true,
    ],
    [
      "Astronomie amateur",
      "Observation du ciel, astrophoto et instruments.",
      [
        "Jupiter",
        "la Lune",
        "les Perséides",
        "le télescope Dobson",
        "l'astrophoto",
        "la nébuleuse d'Orion",
        "Saturne",
        "la pollution lumineuse",
        "les étoiles doubles",
        "la monture équatoriale",
        "les éclipses",
        "la Voie lactée",
      ],
      [
        ["Observations", "Comptes rendus de nuits"],
        ["Instruments", "Télescopes et accessoires"],
      ],
    ],
    [
      "Bricolage & DIY",
      "Projets maison, outils et récup.",
      [
        "la perceuse",
        "le placo",
        "les étagères",
        "la peinture",
        "la palette",
        "le parquet",
        "l'électricité",
        "la plomberie",
        "les meubles en récup",
        "le ponçage",
        "l'impression 3D",
        "l'isolation",
      ],
      [
        ["Projets", "Vos réalisations"],
        ["Outils", "Conseils d'achat et d'usage"],
      ],
    ],
    [
      "Zéro déchet",
      "Réduire ses déchets au quotidien, recettes et astuces.",
      [
        "le vrac",
        "les cosmétiques maison",
        "les bocaux",
        "le compost",
        "la lessive maison",
        "les courses sans emballage",
        "la réparation",
        "la seconde main",
        "les sacs en tissu",
        "le savon solide",
        "les gourdes",
        "le gaspillage alimentaire",
      ],
      [
        ["Astuces", "Gestes du quotidien"],
        ["Recettes", "Produits faits maison"],
      ],
    ],
    [
      "Échecs",
      "Parties, ouvertures et tournois.",
      [
        "la défense sicilienne",
        "les finales",
        "le gambit dame",
        "les problèmes tactiques",
        "le blitz",
        "Lichess",
        "les ouvertures",
        "le tournoi du club",
        "la partie italienne",
        "le classement Elo",
        "les parties lentes",
        "Magnus Carlsen",
      ],
      [
        ["Parties", "Analyses et commentaires"],
        ["Tournois", "Inscriptions et résultats"],
      ],
    ],
    [
      "Entrepreneurs locaux",
      "Réseau d'entrepreneurs : conseils, événements et entraide.",
      [
        "le statut de micro-entrepreneur",
        "la levée de fonds",
        "le business plan",
        "la comptabilité",
        "le réseautage",
        "les subventions",
        "le marketing",
        "le recrutement",
        "la facturation",
        "les incubateurs",
      ],
      [
        ["Conseils", "Questions juridiques et pratiques"],
        ["Événements", "Rencontres et ateliers"],
      ],
      true,
    ],
    [
      "Aquariophilie",
      "Aquariums, plantes et poissons.",
      [
        "le cycle de l'azote",
        "les crevettes",
        "les plantes aquatiques",
        "le filtre",
        "les guppys",
        "le nano-aquarium",
        "le CO2",
        "les tests d'eau",
        "le bac planté",
        "les algues",
        "les combattants",
        "l'éclairage LED",
      ],
      [
        ["Bacs", "Présentez vos aquariums"],
        ["Santé", "Maladies et qualité de l'eau"],
      ],
    ],
    [
      "Escalade",
      "Salle, falaise et bloc.",
      [
        "le bloc",
        "la falaise du Rocher des Dames",
        "les chaussons",
        "l'assurage",
        "la salle d'escalade",
        "la grande voie",
        "les dégaines",
        "la cotation",
        "le pan",
        "la magnésie",
        "la moulinette",
        "Fontainebleau",
      ],
      [
        ["Sorties", "Falaises et salles"],
        ["Technique", "Progresser et s'équiper"],
      ],
      true,
    ],
  ] as GeneratedSeed[]
).map(([name, description, topics, subGroups, isPrivate]) => ({
  name,
  description,
  isPrivate,
  topics,
  faq: [],
  general: [],
  subGroups: subGroups.map(([subName, theme]) => ({ name: subName!, theme: theme!, messages: [] })),
}));

const SEEDS: Seed[] = [
  {
    name: "Randonnée en Alsace",
    description: "Sorties, itinéraires et bons plans pour marcher dans les Vosges et en plaine.",
    topics: [
      "le Hohneck",
      "le Grand Ballon",
      "le lac Blanc",
      "le sentier des Roches",
      "le GR5",
      "le Taennchel",
      "le mont Sainte-Odile",
      "les crêtes",
      "le Petit Ballon",
      "le lac de Kruth",
      "la cascade du Nideck",
      "le Haut-Koenigsbourg",
    ],
    faq: [
      [
        "Faut-il s'inscrire pour participer aux sorties ?",
        "Non, il suffit de répondre dans le canal Général pour qu'on sache combien nous serons.",
      ],
      [
        "Quel niveau faut-il pour les sorties de groupe ?",
        "La plupart font 10 à 15 km pour 500 à 800 m de dénivelé. Le niveau est précisé dans chaque annonce.",
      ],
      [
        "Que faire en cas de mauvais temps ?",
        "La sortie est annulée la veille au soir si Météo-France annonce un orage ou une vigilance jaune.",
      ],
      [
        "Quel équipement minimum prévoir ?",
        "Chaussures de randonnée, 1,5 L d'eau, un coupe-vent, une trousse de secours et la carte IGN ou une trace GPX.",
      ],
      [
        "Les chiens sont-ils acceptés ?",
        "Oui, tenus en laisse, sauf dans les réserves naturelles comme celle du Frankenthal.",
      ],
      [
        "Comment proposer un itinéraire ?",
        "Postez la trace dans le canal Itinéraires avec la distance, le dénivelé et le point de départ.",
      ],
    ],
    general: [
      "Bienvenue à tous ! Présentez-vous et dites-nous où vous aimez marcher.",
      "Salut ! Je marche surtout autour du Hohneck, partant pour des sorties en groupe.",
      "Quelqu'un a des nouvelles de l'état des sentiers après les pluies de la semaine dernière ?",
      "Le GR5 entre le Grand Ballon et le Markstein est praticable, un peu boueux par endroits.",
      "Rappel : on se retrouve dimanche 9h au parking du lac Blanc.",
    ],
    subGroups: [
      {
        name: "Itinéraires",
        theme: "Partage de parcours et de traces GPX",
        messages: [
          "Boucle du lac Vert par le Tanet : 14 km, 650 m D+, superbe en automne.",
          "Je recommande le sentier des Roches au départ du col de la Schlucht, attention au vertige.",
          "Vous utilisez quoi pour les traces ? Visorando ou l'appli IGN ?",
          "L'appli IGN, les fonds de carte au 1:25 000 sont imbattables hors ligne.",
        ],
      },
      {
        name: "Matériel",
        theme: "Chaussures, sacs, conseils d'équipement",
        messages: [
          "Mes chaussures prennent l'eau après 3 ans, des recommandations ?",
          "Les Salomon X Ultra tiennent bien, pense à la membrane Gore-Tex.",
          "Bâtons de marche : indispensables dans les descentes, mes genoux me remercient.",
        ],
      },
    ],
  },
  {
    name: "Développeurs TypeScript",
    description: "Entraide autour de TypeScript, Node.js et de l'écosystème front.",
    topics: [
      "Prisma",
      "vitest",
      "les génériques",
      "Zod",
      "Express 5",
      "TanStack Router",
      "les monorepos pnpm",
      "esbuild",
      "oxlint",
      "les types utilitaires",
      "React 19",
      "les tests d'intégration",
    ],
    faq: [
      [
        "Comment poser une bonne question ?",
        "Donnez le message d'erreur complet, un extrait de code minimal et les versions de TypeScript et Node utilisées.",
      ],
      [
        "Où partager du code long ?",
        "Utilisez un lien vers le TypeScript Playground ou un gist plutôt que de coller 200 lignes dans le canal.",
      ],
      [
        "Quelle version de TypeScript utilisez-vous ?",
        "La dernière version stable avec `strict: true` : c'est la base pour toutes les réponses du groupe.",
      ],
      [
        "Les offres d'emploi sont-elles autorisées ?",
        "Oui, uniquement dans le canal Général, avec la mention [JOB] et la fourchette de salaire.",
      ],
      [
        "Par où commencer quand on débute ?",
        "Le handbook officiel de TypeScript, puis posez vos questions dans le canal Entraide.",
      ],
    ],
    general: [
      "Hello ! Communauté pour échanger sur TS, n'hésitez pas à poser vos questions.",
      "Vous êtes passés à Node 24 en prod ?",
      "Oui depuis un mois, aucun souci, le support natif de TypeScript est pratique pour les scripts.",
      "Quelqu'un a testé oxlint à la place d'ESLint ? Le gain de vitesse est impressionnant.",
    ],
    subGroups: [
      {
        name: "Backend",
        theme: "Express, Prisma, architecture hexagonale",
        messages: [
          "Prisma 7 avec l'adapter pg : il faut bien penser à passer l'adapter au client.",
          "Comment vous structurez vos use cases ? Une classe par commande ?",
          "Une classe par commande avec ses ports injectés, ça se teste très bien avec vitest.",
          "Astuce : `prisma migrate status` avant chaque déploiement, ça évite les surprises.",
        ],
      },
      {
        name: "Frontend",
        theme: "React, TanStack Router, shadcn/ui",
        messages: [
          "TanStack Router génère les routes typées, fini les liens cassés.",
          "shadcn/ui ou une lib de composants classique ?",
          "shadcn, on garde la main sur le code des composants, c'est précieux.",
        ],
      },
      {
        name: "Entraide",
        theme: "Questions de débutants bienvenues",
        messages: [
          "Différence entre `type` et `interface` ? Je ne sais jamais lequel choisir.",
          "Les interfaces se fusionnent et s'étendent, les types gèrent unions et intersections. Pour un objet, les deux marchent.",
          "Merci, c'est plus clair !",
        ],
      },
    ],
  },
  {
    name: "Cuisine du monde",
    description: "Recettes, techniques et découvertes culinaires de tous les pays.",
    topics: [
      "le pad thaï",
      "le kouglof",
      "les macarons",
      "le kimchi",
      "les gyozas",
      "le pain au levain",
      "le curry vert",
      "les ramens",
      "la tarte flambée",
      "le tiramisu",
      "le bibimbap",
      "les crêpes",
    ],
    faq: [
      [
        "Comment partager une recette ?",
        "Indiquez les ingrédients avec leurs quantités, les étapes numérotées et le temps de préparation.",
      ],
      [
        "Où trouver des ingrédients asiatiques à Strasbourg ?",
        "Les épiceries autour de la gare et du quartier de la Krutenau ont un grand choix ; voir le canal Cuisine asiatique.",
      ],
      [
        "Les recettes végétariennes sont-elles les bienvenues ?",
        "Bien sûr ! Ajoutez le tag [VG] au début du message pour qu'on les retrouve facilement.",
      ],
      [
        "Peut-on publier des photos de nos plats ?",
        "Oui, et c'est même encouragé, avec la recette ou au moins la source.",
      ],
      [
        "Organisez-vous des ateliers ?",
        "Un atelier en visio par mois, annoncé dans le canal Général deux semaines à l'avance.",
      ],
    ],
    general: [
      "Partagez ici vos plus belles réussites (et vos ratés) en cuisine !",
      "J'ai enfin réussi mes premiers ramens maison, bouillon 8 h mais ça valait le coup.",
      "Bravo ! Tu as mis quoi comme tare ?",
      "Shoyu, mirin et un peu de saké, réduit à feu doux.",
    ],
    subGroups: [
      {
        name: "Pâtisserie",
        theme: "Gâteaux, viennoiseries et desserts",
        messages: [
          "Mes macarons craquent toujours à la cuisson, une idée ?",
          "Laisse-les croûter 30 min avant d'enfourner et baisse le four à 145 °C.",
          "Recette de kouglof de ma grand-mère : levain, raisins macérés au kirsch, moule en terre.",
        ],
      },
      {
        name: "Cuisine asiatique",
        theme: "Japon, Corée, Thaïlande, Vietnam…",
        messages: [
          "Où trouver du gochujang à Strasbourg ?",
          "À l'épicerie asiatique près de la gare, rayon du fond.",
          "Le kimchi maison se garde 3 semaines au frigo, il devient meilleur avec le temps.",
        ],
      },
    ],
  },
  {
    name: "Club lecture privé",
    description: "Un petit cercle de lecture : un livre par mois, discussions sur invitation.",
    topics: [
      "« Les Furtifs »",
      "« Klara et le Soleil »",
      "« Le Maître et Marguerite »",
      "« Dune »",
      "« L'Étranger »",
      "« Les Misérables »",
      "« 1984 »",
      "« Cent ans de solitude »",
      "« La Horde du Contrevent »",
      "« Le Nom de la rose »",
    ],
    faq: [
      [
        "Comment est choisi le livre du mois ?",
        "Par un vote parmi les propositions du canal Suggestions, clos le 20 de chaque mois.",
      ],
      [
        "Quand ont lieu les réunions ?",
        "Le dernier samedi du mois à 18 h, en alternance chez un membre et en visio.",
      ],
      [
        "Peut-on inviter quelqu'un ?",
        "Oui, demandez à un modérateur : il acceptera sa demande d'adhésion à la communauté.",
      ],
      [
        "Et si je n'ai pas fini le livre ?",
        "Venez quand même ! On prévient avant de parler de la fin pour éviter les spoilers.",
      ],
    ],
    isPrivate: true,
    general: [
      "Livre de décembre : « Les Furtifs » d'Alain Damasio.",
      "J'en suis à la moitié, le style demande un temps d'adaptation mais c'est brillant.",
      "Prochaine réunion le 28, chez moi ou en visio ?",
    ],
    subGroups: [
      {
        name: "Suggestions",
        theme: "Propositions pour les prochains mois",
        messages: [
          "Je propose « Klara et le Soleil » de Kazuo Ishiguro pour janvier.",
          "Bonne idée, ou alors un classique : « Le Maître et Marguerite » ?",
        ],
      },
    ],
  },
  ...GENERATED_SEEDS,
];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Each seeded channel is topped up to this many messages. */
const TARGET_PER_CHANNEL = 420;
/** Each seeded community's FAQ is topped up to this many entries. */
const FAQ_PER_COMMUNITY = 25;

const TEMPLATES = [
  "Quelqu'un a déjà essayé {t} ?",
  "Petit retour sur {t} : franchement, je recommande.",
  "Je découvre {t}, vous avez des conseils pour bien commencer ?",
  "{t}, c'est surcoté ou pas ? Je suis partagé.",
  "Merci pour les conseils sur {t}, ça m'a bien aidé !",
  "Je me suis planté avec {t} ce week-end, on en reparle 😅",
  "Quelqu'un est dispo pour {t} la semaine prochaine ?",
  "Un bon article sur {t} à partager ?",
  "Mon avis sur {t} a complètement changé en un an.",
  "Pour {t}, prenez votre temps, ça vaut le coup.",
  "J'ai une question bête sur {t}…",
  "Pas de question bête ! Vas-y, on t'écoute.",
  "Encore {t} ? On ne s'en lasse pas 😄",
  "{t} reste mon préféré, de loin.",
  "Je note pour {t}, merci !",
  "Retour d'expérience sur {t} : plus simple que prévu.",
  "Attention avec {t}, il y a quelques pièges.",
  "Qui a un bon plan pour {t} ?",
  "Je partage mes notes sur {t} si ça intéresse quelqu'un.",
  "Oui, carrément intéressé !",
  "Pareil, je suis preneur.",
  "Je confirme, {t} m'a bluffé.",
  "On pourrait faire une session spéciale {t} ?",
  "Bonne idée, je m'occupe d'organiser.",
  "Quelqu'un a comparé {t} avec ce qu'on a vu le mois dernier ?",
  "Hâte de lire vos retours sur {t}.",
  "C'est noté, merci à tous 🙏",
  "Je reviens de {t}, photos et détails ce soir.",
  "{t} : trois choses que j'aurais aimé savoir avant.",
  "Je découvre ce groupe, ravi d'être là !",
  "Quelqu'un peut résumer ce qu'on a dit sur {t} ?",
  "J'ai épinglé un message sur {t}, allez voir la base de connaissances.",
  "Pour moi {t}, c'est le meilleur souvenir de l'année.",
  "Vous avez un budget à conseiller pour {t} ?",
  "Je trouve qu'on parle trop peu de {t} ici.",
  "Quelqu'un connaît un groupe local autour de {t} ?",
  "Petite mise à jour sur {t} : tout s'est bien passé !",
  "Il me faut combien de temps pour {t}, à votre avis ?",
  "Débat du jour : {t}, oui ou non ?",
  "Oui, sans hésiter.",
  "Ça dépend vraiment du contexte.",
  "Je n'ai jamais osé me lancer dans {t}.",
  "Lance-toi, on est là pour t'aider !",
  "Excellent fil, merci à tous pour vos réponses.",
  "On en reparle à la prochaine rencontre ?",
];

const FAQ_TEMPLATES: [question: string, answer: string][] = [
  [
    "Où trouver des infos fiables sur {t} ?",
    "Commencez par les messages épinglés de la communauté sur {t}, puis utilisez la recherche pour retrouver les anciennes discussions.",
  ],
  [
    "Est-ce que {t}, c'est accessible aux débutants ?",
    "Oui, à condition de prendre son temps. Demandez conseil dans le canal adapté avant de vous lancer.",
  ],
  [
    "Peut-on proposer une session autour de {t} ?",
    "Bien sûr : postez votre proposition dans le canal Général, un modérateur la relaiera.",
  ],
  [
    "Qui contacter pour une question sur {t} ?",
    "Posez-la dans le canal concerné : les modérateurs et co-modérateurs répondent en général sous 24 h.",
  ],
];

/** Deterministic PRNG so reruns of a fresh database generate the same history. */
function random(seed: number) {
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
}

/** Tops every seeded community's FAQ up to FAQ_PER_COMMUNITY: hand-written entries first. */
async function seedFaq() {
  for (const seed of SEEDS) {
    const community = await database.community.findUnique({
      where: { name: seed.name },
      include: { faqEntries: { select: { question: true } } },
    });
    if (!community) continue;
    const existing = new Set(community.faqEntries.map((entry) => entry.question));
    const generated = seed.topics.flatMap((topic) =>
      FAQ_TEMPLATES.map(([q, a]) => [q.replace("{t}", topic), a.replace("{t}", topic)] as const),
    );
    const missing = [...seed.faq, ...generated]
      .filter(([question]) => !existing.has(question))
      .slice(0, FAQ_PER_COMMUNITY - existing.size);
    if (missing.length === 0) continue;
    await database.faqEntry.createMany({
      data: missing.map(([question, answer]) => ({ communityId: community.id, question, answer })),
    });
    console.log(`« ${seed.name} » : +${missing.length} entrées de FAQ.`);
  }
}

/** Pins the oldest message of seeded channels that have no pinned message yet. */
async function pinOnePerChannel() {
  const subGroups = await database.subGroup.findMany({
    where: {
      rainbowBubbleId: { startsWith: BUBBLE_PREFIX },
      messages: { none: { pinnedAt: { not: null } } },
    },
    select: { id: true },
  });
  for (const subGroup of subGroups) {
    const first = await database.message.findFirst({
      where: { subGroupId: subGroup.id },
      orderBy: { createdAt: "asc" },
    });
    if (first) {
      await database.message.update({ where: { id: first.id }, data: { pinnedAt: new Date() } });
    }
  }
  console.log(`${subGroups.length} messages épinglés.`);
}

/** Tops every seeded channel up to TARGET_PER_CHANNEL with generated, older messages. */
async function fill() {
  for (const [index, seed] of SEEDS.entries()) {
    const subGroups = await database.subGroup.findMany({
      where: { community: { name: seed.name }, rainbowBubbleId: { startsWith: BUBBLE_PREFIX } },
      include: { members: true, _count: { select: { messages: true } } },
    });
    for (const [s, subGroup] of subGroups.entries()) {
      const missing = TARGET_PER_CHANNEL - subGroup._count.messages;
      if (missing <= 0 || subGroup.members.length === 0) continue;
      const rand = random(index * 100 + s + 1);
      const lines = TEMPLATES.flatMap((template) =>
        seed.topics.map((topic) => template.replace("{t}", topic)),
      ).sort(() => rand() - 0.5);
      // Older than the hand-written messages (last two weeks), so those stay at the bottom.
      const start = Date.now() - 60 * DAY;
      const step = (45 * DAY) / missing;
      await database.message.createMany({
        data: Array.from({ length: missing }, (_, i) => ({
          subGroupId: subGroup.id,
          authorId: subGroup.members[Math.floor(rand() * subGroup.members.length)]!.userId,
          text: lines[i % lines.length]!,
          createdAt: new Date(start + i * step + rand() * step),
          rainbowSyncStatus: "SYNCED" as const,
        })),
      });
      console.log(`« ${seed.name} » / ${subGroup.name} : +${missing} messages.`);
    }
  }
}

async function clean() {
  const { count } = await database.community.deleteMany({
    where: { subGroups: { some: { rainbowBubbleId: { startsWith: BUBBLE_PREFIX } } } },
  });
  console.log(
    `${count} communautés de démo supprimées (sous-groupes, membres et messages inclus).`,
  );
}

async function seed() {
  const users = await database.user.findMany({ orderBy: { createdAt: "asc" } });
  if (users.length === 0) throw new Error("Aucun utilisateur : connectez-vous au moins une fois.");
  const [moderator, ...others] = users;

  for (const [index, seed] of SEEDS.entries()) {
    if (await database.community.findUnique({ where: { name: seed.name } })) {
      console.log(`« ${seed.name} » existe déjà, ignorée.`);
      continue;
    }
    // Everyone joins public communities; the private one keeps only half the users.
    const members = seed.isPrivate ? users.slice(0, Math.ceil(users.length / 2)) : users;
    const channels = [
      { ...GENERAL_CHANNEL, kind: "GENERAL" as const, messages: seed.general },
      ...seed.subGroups.map((subGroup) => ({ ...subGroup, kind: "THEMATIC" as const })),
    ];
    // Messages spread over the last two weeks, oldest first.
    let at = Date.now() - 14 * 24 * 60 * MINUTE + index * 90 * MINUTE;

    await database.community.create({
      data: {
        name: seed.name,
        description: seed.description,
        isPrivate: seed.isPrivate ?? false,
        members: {
          create: members.map((user, i) => ({
            userId: user.id,
            role: user === moderator ? "MODERATOR" : i === 1 ? "COMODERATOR" : "MEMBER",
          })),
        },
        subGroups: {
          create: channels.map((channel) => ({
            name: channel.name,
            theme: channel.theme,
            kind: channel.kind,
            rainbowBubbleId: `${BUBBLE_PREFIX}${randomUUID()}`,
            members: { create: members.map((user) => ({ userId: user.id })) },
            messages: {
              create: channel.messages.map((text, i) => {
                at += (37 + ((i * 53) % 400)) * MINUTE;
                const author = i === 0 ? moderator! : (others[i % others.length] ?? moderator!);
                return {
                  text,
                  authorId: members.includes(author) ? author.id : moderator!.id,
                  createdAt: new Date(at),
                  rainbowSyncStatus: "SYNCED" as const,
                  // Pin the opening message of each channel so the knowledge base isn't empty.
                  pinnedAt: i === 0 ? new Date(at + MINUTE) : null,
                };
              }),
            },
          })),
        },
      },
    });
    const total = channels.reduce((sum, channel) => sum + channel.messages.length, 0);
    console.log(`« ${seed.name} » : ${channels.length} canaux, ${total} messages.`);
  }
}

try {
  if (process.argv.includes("--clean")) await clean();
  else {
    await seed();
    await fill();
    await pinOnePerChannel();
    await seedFaq();
  }
} finally {
  await database.$disconnect();
}

import Link from "next/link";
// Version « ssr » de Phosphor : utilisable dans un composant serveur (pas de contexte React).
import {
  ArrowRightIcon,
  BookOpenIcon,
  CameraIcon,
  ClockCounterClockwiseIcon,
  MapTrifoldIcon,
  RobotIcon,
  UserCheckIcon,
} from "@phosphor-icons/react/ssr";

// Les trois entrées de l'application
const ENTREES = [
  {
    href: "/terrain",
    icone: CameraIcon,
    titre: "Signaler un arbre",
    texte: "Sur le terrain : 4 photos guidées, la position GPS, 2 questions. Pré-diagnostic en moins de 2 minutes.",
    principal: true,
  },
  {
    href: "/carnet",
    icone: MapTrifoldIcon,
    titre: "Tableau de bord",
    texte: "La carte des arbres suivis, les urgences et les contrôles à programmer.",
    principal: false,
  },
  {
    href: "/carnet#liste",
    icone: BookOpenIcon,
    titre: "Carnets des arbres",
    texte: "La fiche de chaque arbre et son carnet de santé : photos datées, analyses, décisions.",
    principal: false,
  },
];

// Le principe : l'IA propose, l'agent décide, le carnet garde la trace.
const ETAPES = [
  {
    icone: RobotIcon,
    titre: "L'IA propose",
    texte: "Espèce, symptômes, hypothèses classées et urgence : une proposition expliquée, jamais une certitude.",
  },
  {
    icone: UserCheckIcon,
    titre: "L'agent décide",
    texte: "C'est sa validation qui fixe l'état de l'arbre. Les cas graves ou réglementés partent vers un expert.",
  },
  {
    icone: ClockCounterClockwiseIcon,
    titre: "Le carnet garde la trace",
    texte: "Chaque visite reste consultable : photos, analyse, décision, auteur et date.",
  },
];

// Légende des niveaux d'urgence. Les couleurs viennent uniquement des variables --urgence-*.
const URGENCES = [
  { classe: "bg-urgence-vert", nom: "Vert", action: "Suivi normal à la prochaine tournée" },
  { classe: "bg-urgence-orange", nom: "Orange", action: "Contrôle à programmer, expertise si besoin" },
  { classe: "bg-urgence-rouge", nom: "Rouge", action: "Sécuriser le site, alerter le service compétent" },
];

export default function Accueil() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 py-10">
      <header className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">Sainte-Maxime · Espaces verts</p>
        <h1 className="text-4xl font-semibold tracking-tight">Arbor&apos;IA</h1>
        <p className="text-lg text-muted-foreground">
          Photographiez un arbre, obtenez un pré-diagnostic expliqué et décidez de la suite. Chaque arbre garde son
          carnet de santé.
        </p>
      </header>

      <nav aria-label="Accès principaux" className="grid gap-3 sm:grid-cols-3">
        {ENTREES.map(({ href, icone: Icone, titre, texte, principal }) => (
          <Link
            key={href}
            href={href}
            className={`group flex flex-col gap-2 rounded-xl border p-4 transition-colors ${
              principal ? "bg-primary text-primary-foreground hover:bg-primary/90" : "hover:bg-muted"
            }`}
          >
            <Icone className="size-7" />
            <span className="flex items-center gap-1 text-lg font-semibold">
              {titre}
              <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className={`text-sm ${principal ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
              {texte}
            </span>
          </Link>
        ))}
      </nav>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">L&apos;IA propose, l&apos;agent décide.</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {ETAPES.map(({ icone: Icone, titre, texte }) => (
            <li key={titre} className="flex gap-3 sm:flex-col">
              <Icone className="mt-0.5 size-6 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium">{titre}</p>
                <p className="text-sm text-muted-foreground">{texte}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">Niveaux d&apos;urgence</h2>
        <ul className="flex flex-col gap-2">
          {URGENCES.map(({ classe, nom, action }) => (
            <li key={nom} className="flex items-center gap-3 text-sm">
              <span className={`size-3 shrink-0 rounded-full ${classe}`} aria-hidden />
              <span className="w-16 shrink-0 font-medium">{nom}</span>
              <span className="text-muted-foreground">{action}</span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-auto text-xs text-muted-foreground">
        Pré-diagnostic indicatif : il ne remplace pas l&apos;expertise d&apos;un arboriste. Aucun produit de traitement
        n&apos;est prescrit et aucune intervention irréversible n&apos;est engagée sans validation humaine. Prototype
        Hack&apos;in Var 2026.
      </footer>
    </main>
  );
}

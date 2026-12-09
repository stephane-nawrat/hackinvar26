import Link from "next/link";
// Version « ssr » de Phosphor : utilisable dans un composant serveur (pas de contexte React).
import {
  CalculatorIcon,
  CameraIcon,
  EyeIcon,
  MapTrifoldIcon,
  UserCheckIcon,
} from "@phosphor-icons/react/ssr";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Les trois étages de l'architecture, dans l'ordre du principe.
const ETAPES = [
  {
    icone: EyeIcon,
    titre: "L'IA observe",
    texte: "Elle décrit les indices visibles sur chaque photo, sans poser de diagnostic.",
  },
  {
    icone: CalculatorIcon,
    titre: "Le code conclut",
    texte: "Des règles issues de fiches versionnées calculent hypothèses, confiance et urgence.",
  },
  {
    icone: UserCheckIcon,
    titre: "L'agent décide",
    texte: "Il valide ou corrige une observation ; le résultat se recalcule aussitôt.",
  },
];

// Légende des niveaux d'urgence. Les couleurs viennent uniquement des variables --urgence-*.
const URGENCES = [
  { classe: "bg-urgence-vert", nom: "Vert", action: "Surveillance à la prochaine tournée" },
  { classe: "bg-urgence-orange", nom: "Orange", action: "Contrôle rapproché, expertise demandée" },
  { classe: "bg-urgence-rouge", nom: "Rouge", action: "Sécuriser le site, alerter le service compétent" },
];

export default function Accueil() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-10 px-4 py-12">
      <header className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">Sainte-Maxime · Espaces verts</p>
        <h1 className="text-4xl font-semibold tracking-tight">Arbor&apos;IA</h1>
        <p className="text-lg text-muted-foreground">
          Photographiez un arbre, obtenez un pré-diagnostic expliqué et la prochaine action à
          mener.
        </p>
      </header>

      <nav className="flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" className="sm:flex-1">
          <Link href="/terrain">
            <CameraIcon data-icon="inline-start" />
            Signaler un arbre
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="sm:flex-1">
          <Link href="/tableau">
            <MapTrifoldIcon data-icon="inline-start" />
            Tableau de bord
          </Link>
        </Button>
      </nav>

      <Card>
        <CardHeader>
          <CardTitle>L&apos;IA observe, le code conclut, l&apos;agent décide.</CardTitle>
          <CardDescription>
            Chaque conclusion s&apos;explique : indices observés, fiche citée, niveau de confiance.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-4">
            {ETAPES.map(({ icone: Icone, titre, texte }) => (
              <li key={titre} className="flex gap-3">
                <Icone className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                <div>
                  <p className="font-medium">{titre}</p>
                  <p className="text-sm text-muted-foreground">{texte}</p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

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
        Pré-diagnostic indicatif : il ne remplace pas l&apos;expertise d&apos;un arboriste. Les cas
        graves, ambigus ou réglementés sont toujours renvoyés vers un expert. Prototype Hack&apos;in
        Var 2026.
      </footer>
    </main>
  );
}

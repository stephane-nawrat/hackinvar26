"use client";
// Mini-carte de la fiche : la carte du carnet, centrée sur un seul arbre.
import dynamic from "next/dynamic";

import type { ArbreResume } from "@/lib/carnet/depot";

const Carte = dynamic(() => import("../CarteLeaflet"), {
  ssr: false,
  loading: () => <div className="h-56 animate-pulse rounded-lg bg-muted" />,
});

export function MiniCarte({ arbre }: { arbre: ArbreResume }) {
  return <Carte arbres={[arbre]} selection={null} onSelection={() => {}} hauteur="h-56" lienFiche={false} />;
}

// /carnet — vue du Back Carnet : tous les arbres de la base, sur une carte et dans une liste.
// Sert à vérifier la base fictive (positions, états) et à montrer le tableau de bord en démo.
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";

import { Button } from "@/components/ui/button";
import { listerArbres } from "@/lib/carnet/depot";
import { CarteArbres } from "./CarteArbres";

export const metadata = { title: "Carnet des arbres · Arbor'IA" };

export default function PageCarnet() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-3">
        <Button asChild variant="ghost" size="sm" className="self-start">
          <Link href="/">
            <ArrowLeftIcon data-icon="inline-start" />
            Accueil
          </Link>
        </Button>
        <div>
          <p className="text-sm text-muted-foreground">Sainte-Maxime · Espaces verts</p>
          <h1 className="text-2xl font-semibold tracking-tight">Carnet des arbres</h1>
          <p className="text-sm text-muted-foreground">
            État validé de chaque arbre suivi. Données de démonstration fictives.
          </p>
        </div>
      </header>

      {/* Avec cacheComponents, la lecture de la base doit être dans un Suspense. */}
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement des arbres…</p>}>
        <ArbresDeLaBase />
      </Suspense>
    </main>
  );
}

async function ArbresDeLaBase() {
  await connection(); // lecture à chaque visite, jamais figée au build
  // Le catch ne couvre que la lecture de la base (pas le JSX, que try/catch n'attrape pas).
  const arbres = await listerArbres().catch(() => null);
  if (!arbres) {
    // Mode dégradé : jamais d'écran blanc.
    return (
      <p className="rounded-md border p-4 text-sm">
        La base de données ne répond pas pour le moment. Rechargez la page dans un instant.
      </p>
    );
  }
  return <CarteArbres arbres={arbres} />;
}

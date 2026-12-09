// Affichée quand l'arbre demandé n'existe pas (notFound() dans page.tsx).
import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function ArbreIntrouvable() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start gap-3 px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Arbre introuvable</h1>
      <p className="text-muted-foreground">Cet arbre n&apos;existe pas ou a été supprimé du carnet.</p>
      <Button asChild variant="outline">
        <Link href="/carnet">Retour au carnet des arbres</Link>
      </Button>
    </main>
  );
}

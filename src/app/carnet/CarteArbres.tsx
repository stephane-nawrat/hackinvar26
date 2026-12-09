"use client";
// Tableau de bord du carnet : chiffres clés (qui servent aussi de filtres), carte, liste.
// La carte et la liste partagent l'arbre sélectionné : un clic d'un côté met l'autre à jour.
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ArbreResume, Etat } from "@/lib/carnet/depot"; // import de TYPE seulement : aucun code serveur n'arrive ici

// Leaflet utilise window : la carte n'est chargée que dans le navigateur.
const Carte = dynamic(() => import("./CarteLeaflet"), {
  ssr: false,
  loading: () => <div className="h-[55vh] animate-pulse rounded-lg bg-muted" />,
});

type Filtre = "tous" | "rouge" | "orange" | "inconnu";

const ORDRE_URGENCE: Record<Etat, number> = { rouge: 0, orange: 1, inconnu: 2, vert: 3 };
const LIBELLE_ETAT: Record<Etat, string> = {
  rouge: "Urgence",
  orange: "À programmer",
  inconnu: "Non évalué",
  vert: "Suivi normal",
};
const PASTILLE: Record<Etat, string> = {
  rouge: "bg-urgence-rouge",
  orange: "bg-urgence-orange",
  vert: "bg-urgence-vert",
  inconnu: "bg-muted-foreground",
};

export function CarteArbres({ arbres }: { arbres: ArbreResume[] }) {
  const [filtre, setFiltre] = useState<Filtre>("tous");
  const [selection, setSelection] = useState<string | null>(null);

  const nb = (etat: Etat) => arbres.filter((a) => a.etat === etat).length;
  const visibles = (filtre === "tous" ? arbres : arbres.filter((a) => a.etat === filtre))
    .toSorted((a, b) => ORDRE_URGENCE[a.etat] - ORDRE_URGENCE[b.etat] || a.code.localeCompare(b.code));

  const choisirFiltre = (f: Filtre) => {
    setFiltre(f);
    setSelection(null);
  };

  return (
    <section className="flex flex-col gap-4">
      {/* Chiffres clés = filtres */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Indicateur libelle="Arbres suivis" valeur={arbres.length} actif={filtre === "tous"} onClick={() => choisirFiltre("tous")} />
        <Indicateur libelle="Urgences" valeur={nb("rouge")} pastille={PASTILLE.rouge} actif={filtre === "rouge"} onClick={() => choisirFiltre("rouge")} />
        <Indicateur libelle="À programmer" valeur={nb("orange")} pastille={PASTILLE.orange} actif={filtre === "orange"} onClick={() => choisirFiltre("orange")} />
        <Indicateur libelle="Non évalués" valeur={nb("inconnu")} pastille={PASTILLE.inconnu} actif={filtre === "inconnu"} onClick={() => choisirFiltre("inconnu")} />
      </div>

      <Carte arbres={visibles} selection={selection} onSelection={setSelection} />

      <div id="liste" className="flex scroll-mt-4 items-baseline justify-between">
        <h2 className="text-base font-medium">
          {filtre === "tous" ? "Tous les arbres" : LIBELLE_ETAT[filtre]}
        </h2>
        <p className="text-xs text-muted-foreground">
          {visibles.length} sur {arbres.length} · urgences en premier
        </p>
      </div>

      {visibles.length === 0 ? (
        <p className="rounded-md border p-4 text-sm text-muted-foreground">Aucun arbre dans cette catégorie.</p>
      ) : (
        <div className="max-h-[50vh] overflow-auto rounded-lg border">
          <Table>
            <TableHeader className="sticky top-0 bg-background">
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Arbre</TableHead>
                <TableHead className="hidden sm:table-cell">Espèce</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Fiche</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((a) => (
                <TableRow
                  key={a.id}
                  data-state={selection === a.id ? "selected" : undefined}
                  className="cursor-pointer"
                  onClick={() => setSelection(a.id)}
                >
                  <TableCell className="font-mono text-xs">{a.code}</TableCell>
                  <TableCell className="max-w-48 truncate">{a.nom}</TableCell>
                  <TableCell className="hidden italic text-muted-foreground sm:table-cell">
                    {a.espece ?? "à confirmer"}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <span className={`size-2.5 shrink-0 rounded-full ${PASTILLE[a.etat]}`} aria-hidden />
                      {LIBELLE_ETAT[a.etat]}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    {/* stopPropagation : ouvrir la fiche sans déclencher la sélection sur la carte */}
                    <Link
                      href={`/carnet/${a.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-sm font-medium underline-offset-4 hover:underline"
                    >
                      Fiche
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

function Indicateur(props: { libelle: string; valeur: number; pastille?: string; actif: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.actif}
      onClick={props.onClick}
      className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors hover:bg-muted ${
        props.actif ? "border-foreground bg-muted" : ""
      }`}
    >
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {props.pastille && <span className={`size-2.5 rounded-full ${props.pastille}`} aria-hidden />}
        {props.libelle}
      </span>
      <span className="text-2xl font-semibold tabular-nums">{props.valeur}</span>
    </button>
  );
}

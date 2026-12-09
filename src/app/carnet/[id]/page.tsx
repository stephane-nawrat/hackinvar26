// /carnet/[id] — fiche d'identité d'un arbre + carnet de santé (ses visites, la plus récente en haut).
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeftIcon, CheckCircleIcon, ImageIcon, WarningIcon } from "@phosphor-icons/react/ssr";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { lireCarnet, type Arbre, type Etat, type StatutVisite, type Visite } from "@/lib/carnet/depot";
import { BlocAnalyse, lireAnalyse } from "./AnalyseIA";
import { MiniCarte } from "./MiniCarte";

export const metadata = { title: "Fiche arbre · Arbor'IA" };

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
const LIBELLE_STATUT: Record<StatutVisite, string> = {
  a_analyser: "Photos reçues, analyse en attente",
  a_valider: "Analyse reçue, à valider par l'agent",
  validee: "Validée par l'agent",
  erreur: "Erreur pendant l'analyse",
};
const LIBELLE_ORGANE = { ensemble: "Ensemble", feuilles: "Feuilles", tronc: "Tronc", zone: "Zone atteinte" } as const;
const LIBELLE_REPONSE = { oui: "oui", non: "non", ne_sait_pas: "ne sait pas" } as const;

const date = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(iso));

export default function PageFiche({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6">
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link href="/carnet">
          <ArrowLeftIcon data-icon="inline-start" />
          Carnet des arbres
        </Link>
      </Button>
      {/* Avec cacheComponents, la lecture de la base doit être dans un Suspense. */}
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement de la fiche…</p>}>
        <Fiche params={params} />
      </Suspense>
    </main>
  );
}

async function Fiche({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // Le catch ne couvre que la lecture de la base (pas le JSX).
  const carnet = await lireCarnet(id).catch(() => undefined);
  if (carnet === undefined) {
    return (
      <p className="rounded-md border p-4 text-sm">
        La base de données ne répond pas pour le moment. Rechargez la page dans un instant.
      </p>
    );
  }
  if (carnet === null) notFound();

  return (
    <>
      <Identite
        arbre={carnet.arbre}
        nbVisites={carnet.visites.length}
        expertRequis={lireAnalyse(carnet.visites[0]?.analyse)?.expertRequis ?? false}
      />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Carnet de santé</h2>
        {carnet.visites.length === 0 ? (
          <p className="rounded-md border p-4 text-sm text-muted-foreground">
            Aucune visite enregistrée pour cet arbre.
          </p>
        ) : (
          <ol className="flex flex-col gap-4">
            {carnet.visites.map((v) => (
              <li key={v.id}>
                <CarteVisite visite={v} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------
// Escalade : visible dès qu'un arbre est rouge ou que la dernière analyse demande un expert
// (cas grave, ambigu ou réglementé). Jamais d'abattage ni de produit proposé ici.
// ---------------------------------------------------------------------------
function Escalade({ rouge }: { rouge: boolean }) {
  return (
    <div
      role="alert"
      className={`flex gap-3 rounded-lg border-2 p-3 text-sm ${rouge ? "border-urgence-rouge" : "border-urgence-orange"}`}
    >
      <WarningIcon className={`mt-0.5 size-5 shrink-0 ${rouge ? "text-urgence-rouge" : "text-urgence-orange"}`} />
      <div>
        <p className="font-semibold">{rouge ? "Escalade : intervention prioritaire" : "Avis d'un expert requis"}</p>
        {rouge ? (
          <ul className="list-disc pl-5">
            <li>Sécuriser la zone sous l&apos;arbre (balisage, accès limité).</li>
            <li>Alerter le service compétent.</li>
            <li>Expertise arboricole requise avant toute intervention.</li>
          </ul>
        ) : (
          <p>Cas ambigu ou réglementé : faire confirmer le diagnostic par un expert ou le service compétent.</p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          Aucune intervention irréversible ni traitement sans validation humaine et vérification réglementaire.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Fiche d'identité
// ---------------------------------------------------------------------------
function Identite({ arbre, nbVisites, expertRequis }: { arbre: Arbre; nbVisites: number; expertRequis: boolean }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        {/* Sans photo, un simple bandeau sur téléphone plutôt qu'un grand carré vide. */}
        <div
          className={`flex w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted sm:aspect-square sm:h-auto sm:w-44 ${
            arbre.photoPrincipale ? "aspect-square" : "h-20"
          }`}
        >
          {arbre.photoPrincipale ? (
            // URL signée temporaire du bucket privé : <img> simple (next/image demanderait de déclarer le domaine).
            // eslint-disable-next-line @next/next/no-img-element
            <img src={arbre.photoPrincipale} alt={`Vue d'ensemble de ${arbre.nom}`} className="size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
              <ImageIcon className="size-6" />
              Pas encore de photo
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="font-mono text-sm text-muted-foreground">{arbre.code}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{arbre.nom}</h1>
          <p>
            {arbre.nomCommun ?? "Espèce à confirmer"}
            {arbre.espece && <span className="italic text-muted-foreground"> · {arbre.espece}</span>}
          </p>
          <span className="flex items-center gap-2 font-medium">
            <span className={`size-3 rounded-full ${PASTILLE[arbre.etat]}`} aria-hidden />
            {LIBELLE_ETAT[arbre.etat]}
          </span>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Site</dt>
            <dd>{arbre.site ?? "—"}</dd>
            <dt className="text-muted-foreground">Dernière visite</dt>
            <dd>{arbre.derniereVisite ? date(arbre.derniereVisite) : "aucune"}</dd>
            <dt className="text-muted-foreground">Visites</dt>
            <dd>{nbVisites}</dd>
            <dt className="text-muted-foreground">Origine</dt>
            <dd>{arbre.fictif ? "Donnée de démonstration" : "Signalé sur le terrain"}</dd>
          </dl>
        </div>
      </div>
      {(arbre.etat === "rouge" || expertRequis) && <Escalade rouge={arbre.etat === "rouge"} />}
      <MiniCarte
        arbre={{
          id: arbre.id,
          code: arbre.code,
          nom: arbre.nom,
          espece: arbre.espece,
          lat: arbre.lat,
          lng: arbre.lng,
          etat: arbre.etat,
          derniereVisite: arbre.derniereVisite,
        }}
      />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Une visite du carnet de santé
// ---------------------------------------------------------------------------
function CarteVisite({ visite }: { visite: Visite }) {
  const analyse = lireAnalyse(visite.analyse);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{date(visite.creeLe)}</CardTitle>
        <p className="text-sm text-muted-foreground">{LIBELLE_STATUT[visite.statut]}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-4 gap-2">
          {visite.photos.map((p) => (
            <figure key={p.organe} className="flex flex-col gap-1">
              <div className="aspect-square overflow-hidden rounded-md border bg-muted">
                {p.url && (
                  <a href={p.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire */}
                    <img src={p.url} alt={`Photo ${LIBELLE_ORGANE[p.organe]}`} className="size-full object-cover" />
                  </a>
                )}
              </div>
              <figcaption className="text-center text-xs text-muted-foreground">{LIBELLE_ORGANE[p.organe]}</figcaption>
            </figure>
          ))}
        </div>

        <p className="text-sm">
          <span className="text-muted-foreground">Contexte : </span>
          arrosage récent {LIBELLE_REPONSE[visite.contexte.arrosage]}, travaux à proximité{" "}
          {LIBELLE_REPONSE[visite.contexte.travaux]}.
        </p>

        {analyse && <BlocAnalyse analyse={analyse} />}

        {visite.decision && (
          <div className="flex items-start gap-2 rounded-md border p-3 text-sm">
            <CheckCircleIcon className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="flex flex-wrap items-center gap-1.5 font-medium">
                Décision de l&apos;agent :
                <span className={`size-2.5 rounded-full ${PASTILLE[visite.decision.couleurRetenue]}`} aria-hidden />
                {LIBELLE_ETAT[visite.decision.couleurRetenue]}
              </p>
              <p className="text-muted-foreground">
                par {visite.decision.par}, le {date(visite.decision.a)}
              </p>
              {visite.decision.commentaire && <p className="mt-1">« {visite.decision.commentaire} »</p>}
            </div>
          </div>
        )}

        {visite.erreur && visite.statut === "erreur" && (
          <p className="text-sm text-muted-foreground">Erreur signalée : {visite.erreur}</p>
        )}
      </CardContent>
    </Card>
  );
}

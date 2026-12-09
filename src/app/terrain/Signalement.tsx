"use client";
// Parcours de signalement sur le terrain : localiser → 4 photos → contexte → envoi et analyse → validation.
// Tout passe par les routes du Back Carnet ; l'IA est appelée côté serveur (…/analyse).
import imageCompression from "browser-image-compression";
import { ArrowLeftIcon, CameraIcon, CheckIcon, MapPinIcon, SpinnerIcon, TimerIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { BlocAnalyse, lireAnalyse } from "../carnet/[id]/AnalyseIA";

// ---------------------------------------------------------------------------
// Constantes du parcours
// ---------------------------------------------------------------------------
const PRISES = [
  { organe: "ensemble", titre: "Vue d'ensemble", consigne: "Arbre entier, de pied en cime, à 5–10 m" },
  { organe: "feuilles", titre: "Feuilles", consigne: "Feuilles, palmes ou aiguilles, au plus près" },
  { organe: "tronc", titre: "Tronc", consigne: "Tronc ou stipe, base comprise" },
  { organe: "zone", titre: "Zone atteinte", consigne: "Zone qui vous inquiète, au plus près" },
] as const;
type Organe = (typeof PRISES)[number]["organe"];
type Reponse = "oui" | "non" | "ne_sait_pas";
type Couleur = "vert" | "orange" | "rouge";

// Position de démonstration (centre de Sainte-Maxime), pour une démo en salle sans GPS.
const POSITION_DEMO = { lat: 43.3095, lng: 6.6355 };
const COULEURS: { valeur: Couleur; libelle: string; classe: string }[] = [
  { valeur: "vert", libelle: "Suivi normal", classe: "bg-urgence-vert" },
  { valeur: "orange", libelle: "À programmer", classe: "bg-urgence-orange" },
  { valeur: "rouge", libelle: "Urgence", classe: "bg-urgence-rouge" },
];

type Proche = { id: string; code: string; nom: string; espece: string | null; distanceM: number };
type Position = { lat: number; lng: number; precisionM: number | null; demo: boolean };
type Etape = "saisie" | "envoi" | "analyse" | "resultat" | "validation";

/** Appel JSON aux routes du Carnet ; renvoie le message d'erreur en français si la route en donne un. */
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const reponse = await fetch(url, init);
  const corps = await reponse.json().catch(() => null);
  if (!reponse.ok) throw new Error(corps?.erreur?.message ?? `Erreur ${reponse.status}`);
  return corps as T;
}

export function Signalement() {
  const router = useRouter();

  // Chronomètre : critère du jury « signalement complet en moins de 2 minutes »
  const debut = useRef<number | null>(null);
  const [secondes, setSecondes] = useState(0);
  const [chronoActif, setChronoActif] = useState(true);
  useEffect(() => {
    debut.current = Date.now();
  }, []);
  useEffect(() => {
    if (!chronoActif) return;
    const t = setInterval(() => setSecondes(Math.floor((Date.now() - (debut.current ?? Date.now())) / 1000)), 1000);
    return () => clearInterval(t);
  }, [chronoActif]);

  // 1. Localiser
  const [position, setPosition] = useState<Position | null>(null);
  const [gpsEnCours, setGpsEnCours] = useState(false);
  const [gpsErreur, setGpsErreur] = useState<string | null>(null);
  const [proches, setProches] = useState<Proche[]>([]);
  const [arbreChoisi, setArbreChoisi] = useState<string>("nouveau");

  // 2. Photos (déjà compressées) et aperçus
  const [photos, setPhotos] = useState<Partial<Record<Organe, File>>>({});
  const [apercus, setApercus] = useState<Partial<Record<Organe, string>>>({});
  const [compression, setCompression] = useState<Organe | null>(null);

  // 3. Contexte
  const [arrosage, setArrosage] = useState<Reponse>("ne_sait_pas");
  const [travaux, setTravaux] = useState<Reponse>("ne_sait_pas");

  // 4–5. Envoi, résultat, validation
  const [etape, setEtape] = useState<Etape>("saisie");
  const [erreur, setErreur] = useState<string | null>(null);
  const [ids, setIds] = useState<{ arbre: string; visite: string } | null>(null);
  const [analyse, setAnalyse] = useState<unknown>(null);
  const [iaErreur, setIaErreur] = useState<string | null>(null);
  const [agent, setAgent] = useState("");
  const [couleur, setCouleur] = useState<Couleur | null>(null);
  const [commentaire, setCommentaire] = useState("");

  // Libère les aperçus en mémoire quand on quitte la page
  const apercusRef = useRef(apercus);
  useEffect(() => {
    apercusRef.current = apercus; // mis à jour après l'affichage (règle React : pas de ref modifiée pendant le rendu)
  }, [apercus]);
  useEffect(() => () => Object.values(apercusRef.current).forEach((u) => u && URL.revokeObjectURL(u)), []);

  async function chercherProches(p: Position) {
    setPosition(p);
    try {
      const { arbres } = await api<{ arbres: Proche[] }>(`/api/arbres/proches?lat=${p.lat}&lng=${p.lng}`);
      setProches(arbres);
      setArbreChoisi(arbres[0]?.id ?? "nouveau");
    } catch {
      setProches([]); // sans la liste, on créera un nouvel arbre
    }
  }

  function localiser() {
    if (!("geolocation" in navigator)) {
      setGpsErreur("Ce navigateur ne donne pas accès au GPS.");
      return;
    }
    setGpsEnCours(true);
    setGpsErreur(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsEnCours(false);
        void chercherProches({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          precisionM: Math.round(pos.coords.accuracy),
          demo: false,
        });
      },
      () => {
        setGpsEnCours(false);
        setGpsErreur("Position indisponible : autorisez la localisation, ou utilisez la position de démonstration.");
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  }

  async function ajouterPhoto(organe: Organe, fichier: File | undefined) {
    if (!fichier) return;
    setCompression(organe);
    try {
      // JPEG de 1600 px et 0,5 Mo maximum : rapide en 4G, et sous la limite de 1 Mo du bucket.
      const compresse = await imageCompression(fichier, {
        maxWidthOrHeight: 1600,
        maxSizeMB: 0.5,
        fileType: "image/jpeg",
        useWebWorker: true,
      });
      const jpeg = new File([compresse], `${organe}.jpg`, { type: "image/jpeg" });
      setPhotos((p) => ({ ...p, [organe]: jpeg }));
      setApercus((a) => {
        if (a[organe]) URL.revokeObjectURL(a[organe]!);
        return { ...a, [organe]: URL.createObjectURL(jpeg) };
      });
    } catch {
      setErreur("Impossible de préparer cette photo. Réessayez avec une autre prise.");
    } finally {
      setCompression(null);
    }
  }

  const manquantes = PRISES.filter((p) => !photos[p.organe]).length;
  const pret = !!position && manquantes === 0 && etape === "saisie";

  async function envoyer() {
    if (!position) return;
    setErreur(null);
    setEtape("envoi");
    try {
      // a. Arbre : celui choisi parmi les proches, sinon un nouvel arbre
      let arbreId = arbreChoisi;
      if (arbreId === "nouveau") {
        const { arbre } = await api<{ arbre: { id: string } }>("/api/arbres", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ lat: position.lat, lng: position.lng }),
        });
        arbreId = arbre.id;
      }

      // b. Visite : 4 photos + contexte
      const form = new FormData();
      for (const p of PRISES) form.append(p.organe, photos[p.organe]!, `${p.organe}.jpg`);
      form.append("contexte", JSON.stringify({ arrosage, travaux }));
      const { visite } = await api<{ visite: { id: string } }>(`/api/arbres/${arbreId}/visites`, {
        method: "POST",
        body: form,
      });
      setIds({ arbre: arbreId, visite: visite.id });

      // c. Analyse IA (côté serveur). En cas d'échec : mode dégradé, validation manuelle.
      setEtape("analyse");
      try {
        const res = await api<{ visite: { analyse: unknown } }>(
          `/api/arbres/${arbreId}/visites/${visite.id}/analyse`,
          { method: "POST" }
        );
        setAnalyse(res.visite.analyse);
        setCouleur(lireAnalyse(res.visite.analyse)?.urgence as Couleur | null ?? null);
      } catch (e) {
        setIaErreur(e instanceof Error ? e.message : "Analyse IA indisponible.");
      }
      setEtape("resultat");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'envoi a échoué. Vérifiez la connexion et réessayez.");
      setEtape("saisie");
    }
  }

  async function valider() {
    if (!ids || !couleur || !agent.trim()) return;
    setErreur(null);
    setEtape("validation");
    try {
      await api(`/api/arbres/${ids.arbre}/visites/${ids.visite}/validation`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ par: agent.trim(), couleurRetenue: couleur, commentaire: commentaire.trim() || null }),
      });
      setChronoActif(false);
      router.push(`/carnet/${ids.arbre}`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La validation a échoué. Réessayez.");
      setEtape("resultat");
    }
  }

  const chrono = `${Math.floor(secondes / 60)} min ${String(secondes % 60).padStart(2, "0")} s`;
  const analyseLue = lireAnalyse(analyse);
  const verrouille = etape !== "saisie";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <ArrowLeftIcon data-icon="inline-start" />
            Accueil
          </Link>
        </Button>
        <span className="flex items-center gap-1.5 text-sm tabular-nums text-muted-foreground" aria-live="off">
          <TimerIcon className="size-4" />
          {chrono}
        </span>
      </header>
      <h1 className="text-2xl font-semibold tracking-tight">Signaler un arbre</h1>

      {/* 1. Localiser */}
      <section className="flex flex-col gap-3">
        <h2 className="font-medium">1. Localiser l&apos;arbre</h2>
        {!position ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={localiser} disabled={gpsEnCours} className="sm:flex-1">
              {gpsEnCours ? <SpinnerIcon className="animate-spin" data-icon="inline-start" /> : <MapPinIcon data-icon="inline-start" />}
              {gpsEnCours ? "Localisation…" : "Me localiser"}
            </Button>
            <Button
              variant="outline"
              onClick={() => void chercherProches({ ...POSITION_DEMO, precisionM: null, demo: true })}
              className="sm:flex-1"
            >
              Position de démonstration
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
            <p>
              {position.demo ? "Position de démonstration (centre de Sainte-Maxime)" : "Position GPS"} :{" "}
              {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
              {position.precisionM !== null && ` (± ${position.precisionM} m)`}
            </p>
            {proches.length > 0 ? (
              <RadioGroup value={arbreChoisi} onValueChange={setArbreChoisi} disabled={verrouille}>
                <p className="text-muted-foreground">Arbre déjà suivi à proximité ?</p>
                {proches.map((a) => (
                  <Label key={a.id} className="flex items-center gap-2 font-normal">
                    <RadioGroupItem value={a.id} />
                    C&apos;est celui-ci : {a.code} · {a.nom} ({a.distanceM} m)
                  </Label>
                ))}
                <Label className="flex items-center gap-2 font-normal">
                  <RadioGroupItem value="nouveau" />
                  Non, c&apos;est un nouvel arbre
                </Label>
              </RadioGroup>
            ) : (
              <p className="text-muted-foreground">Aucun arbre suivi à moins de 15 m : un nouvel arbre sera créé.</p>
            )}
          </div>
        )}
        {gpsErreur && <p className="text-sm text-muted-foreground">{gpsErreur}</p>}
      </section>

      {/* 2. Photos */}
      <section className="flex flex-col gap-3">
        <h2 className="font-medium">2. Prendre les 4 photos</h2>
        <p className="rounded-md bg-muted p-2 text-sm">Évitez de cadrer des personnes ou des plaques d&apos;immatriculation.</p>
        <div className="grid grid-cols-2 gap-3">
          {PRISES.map((p) => (
            <label
              key={p.organe}
              className={`flex cursor-pointer flex-col gap-1 rounded-lg border p-2 text-sm ${verrouille ? "pointer-events-none opacity-60" : "hover:bg-muted"}`}
            >
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted">
                {apercus[p.organe] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:), pas d'optimisation possible
                  <img src={apercus[p.organe]} alt={`Aperçu ${p.titre}`} className="size-full object-cover" />
                ) : compression === p.organe ? (
                  <SpinnerIcon className="size-6 animate-spin text-muted-foreground" />
                ) : (
                  <CameraIcon className="size-8 text-muted-foreground" />
                )}
              </div>
              <span className="flex items-center gap-1 font-medium">
                {photos[p.organe] && <CheckIcon className="size-4" />}
                {p.titre}
              </span>
              <span className="text-xs text-muted-foreground">{p.consigne}</span>
              {/* capture="environment" : ouvre directement l'appareil photo arrière sur téléphone */}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                disabled={verrouille}
                onChange={(e) => void ajouterPhoto(p.organe, e.target.files?.[0])}
              />
            </label>
          ))}
        </div>
      </section>

      {/* 3. Contexte */}
      <section className="flex flex-col gap-3">
        <h2 className="font-medium">3. Contexte</h2>
        <QuestionContexte titre="Arrosage récent ?" valeur={arrosage} onChange={setArrosage} disabled={verrouille} />
        <QuestionContexte titre="Travaux à proximité ?" valeur={travaux} onChange={setTravaux} disabled={verrouille} />
      </section>

      {/* 4. Envoi et analyse */}
      {etape === "saisie" && (
        <Button size="lg" onClick={() => void envoyer()} disabled={!pret}>
          {pret
            ? "Envoyer et analyser"
            : !position
              ? "Localisez d'abord l'arbre"
              : `Encore ${manquantes} photo${manquantes > 1 ? "s" : ""} à prendre`}
        </Button>
      )}
      {(etape === "envoi" || etape === "analyse") && (
        <p className="flex items-center gap-2 rounded-lg border p-3 text-sm">
          <SpinnerIcon className="size-5 animate-spin" />
          {etape === "envoi" ? "Envoi des photos…" : "Analyse des photos par l'IA… (jusqu'à une minute)"}
        </p>
      )}
      {erreur && (
        <p role="alert" className="rounded-lg border border-urgence-rouge p-3 text-sm">
          {erreur}
        </p>
      )}

      {/* 5. Résultat et décision de l'agent */}
      {(etape === "resultat" || etape === "validation") && (
        <section className="flex flex-col gap-4">
          <h2 className="font-medium">4. Résultat</h2>
          {analyseLue ? (
            <BlocAnalyse analyse={analyseLue} />
          ) : (
            <p className="rounded-lg border p-3 text-sm">
              {iaErreur ?? "Analyse IA indisponible."} Les photos sont enregistrées : choisissez vous-même la couleur.
            </p>
          )}

          <div className="flex flex-col gap-3 rounded-lg border p-3">
            <h2 className="font-medium">5. Votre décision</h2>
            <RadioGroup value={couleur ?? ""} onValueChange={(v) => setCouleur(v as Couleur)}>
              {COULEURS.map((c) => (
                <Label key={c.valeur} className="flex items-center gap-2 font-normal">
                  <RadioGroupItem value={c.valeur} />
                  <span className={`size-2.5 rounded-full ${c.classe}`} aria-hidden />
                  {c.libelle}
                  {analyseLue?.urgence === c.valeur && <span className="text-xs text-muted-foreground">(proposé par l&apos;IA)</span>}
                </Label>
              ))}
            </RadioGroup>
            <div className="flex flex-col gap-1">
              <Label htmlFor="agent">Votre nom</Label>
              <Input id="agent" value={agent} onChange={(e) => setAgent(e.target.value)} placeholder="Ex. : Camille D." />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="commentaire">Commentaire (facultatif)</Label>
              <Input id="commentaire" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
            </div>
            <Button onClick={() => void valider()} disabled={!couleur || !agent.trim() || etape === "validation"}>
              {etape === "validation" ? "Validation…" : "Valider et voir la fiche"}
            </Button>
            <p className="text-xs text-muted-foreground">
              C&apos;est votre décision qui fixe l&apos;état de l&apos;arbre sur la carte, pas celle de l&apos;IA.
            </p>
          </div>
        </section>
      )}
    </main>
  );
}

function QuestionContexte(props: { titre: string; valeur: Reponse; onChange: (v: Reponse) => void; disabled: boolean }) {
  const options: { v: Reponse; l: string }[] = [
    { v: "oui", l: "Oui" },
    { v: "non", l: "Non" },
    { v: "ne_sait_pas", l: "Je ne sais pas" },
  ];
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <p>{props.titre}</p>
      <RadioGroup
        value={props.valeur}
        onValueChange={(v) => props.onChange(v as Reponse)}
        disabled={props.disabled}
        className="flex flex-wrap gap-4"
      >
        {options.map((o) => (
          <Label key={o.v} className="flex items-center gap-2 font-normal">
            <RadioGroupItem value={o.v} />
            {o.l}
          </Label>
        ))}
      </RadioGroup>
    </div>
  );
}

// Dépôt du Back Carnet : SEUL endroit qui lit et écrit les tables Supabase.
// Il convertit les colonnes de la base (snake_case) en champs d'API (camelCase).
import "server-only";

import { getSupabase } from "@/lib/carnet/supabase";

// ---------------------------------------------------------------------------
// Types — repris de ARCHITECTURE.md section 5 (partie Back Carnet).
// À remplacer par un import de src/lib/contrats.ts dès qu'il est fusionné sur main.
// ---------------------------------------------------------------------------
export type Couleur = "vert" | "orange" | "rouge";
export type Etat = Couleur | "inconnu";

export type Arbre = {
  id: string;
  code: string; // "SMX-0042"
  nom: string;
  espece: string | null;
  nomCommun: string | null;
  lat: number;
  lng: number;
  site: string | null;
  photoPrincipale: string | null; // URL signée (null tant qu'aucune photo)
  etat: Etat;
  creeLe: string;
  derniereVisite: string | null;
  fictif: boolean;
};

export type ArbreResume = Pick<
  Arbre,
  "id" | "code" | "nom" | "espece" | "lat" | "lng" | "etat" | "derniereVisite"
>;

// Ligne telle que stockée en base (supabase/schema.sql)
type LigneArbre = {
  id: string;
  numero: number;
  nom: string;
  espece: string | null;
  nom_commun: string | null;
  lat: number;
  lng: number;
  site: string | null;
  photo_principale: string | null;
  etat: Etat;
  cree_le: string;
  derniere_visite: string | null;
  fictif: boolean;
};

const COLONNES_RESUME = "id, numero, nom, espece, lat, lng, etat, derniere_visite";

// ---------------------------------------------------------------------------
// Conversions base → API
// ---------------------------------------------------------------------------
const code = (numero: number) => `SMX-${String(numero).padStart(4, "0")}`;

function versResume(l: Pick<LigneArbre, "id" | "numero" | "nom" | "espece" | "lat" | "lng" | "etat" | "derniere_visite">): ArbreResume {
  return {
    id: l.id,
    code: code(l.numero),
    nom: l.nom,
    espece: l.espece,
    lat: l.lat,
    lng: l.lng,
    etat: l.etat,
    derniereVisite: l.derniere_visite,
  };
}

function versArbre(l: LigneArbre): Arbre {
  return {
    ...versResume(l),
    nomCommun: l.nom_commun,
    site: l.site,
    photoPrincipale: null, // URL signée ajoutée quand les visites avec photos existeront
    creeLe: l.cree_le,
    fictif: l.fictif,
  };
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------
export async function listerArbres(etat?: Etat): Promise<ArbreResume[]> {
  let requete = getSupabase().from("arbres").select(COLONNES_RESUME).order("numero");
  if (etat) requete = requete.eq("etat", etat);
  const { data, error } = await requete;
  if (error) throw error;
  return data.map(versResume);
}

/** Distance en mètres entre deux points GPS (formule de Haversine). */
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Arbres à moins de `rayonM` mètres, du plus proche au plus lointain (anti-doublon). */
export async function arbresProches(lat: number, lng: number, rayonM = 15) {
  // 1. Pré-filtre rapide en base : un carré d'environ 2 × rayon autour du point.
  const dLat = rayonM / 111_320;
  const dLng = rayonM / (111_320 * Math.cos((lat * Math.PI) / 180));
  const { data, error } = await getSupabase()
    .from("arbres")
    .select(COLONNES_RESUME)
    .gte("lat", lat - dLat)
    .lte("lat", lat + dLat)
    .gte("lng", lng - dLng)
    .lte("lng", lng + dLng);
  if (error) throw error;

  // 2. Distance exacte, puis tri.
  return data
    .map((l) => ({ ...versResume(l), distanceM: Math.round(distanceM(lat, lng, l.lat, l.lng)) }))
    .filter((a) => a.distanceM <= rayonM)
    .sort((a, b) => a.distanceM - b.distanceM);
}

// ---------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------
export async function creerArbre(entree: { lat: number; lng: number; nom?: string; site?: string }): Promise<Arbre> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("arbres")
    .insert({
      lat: entree.lat,
      lng: entree.lng,
      site: entree.site ?? null,
      nom: entree.nom ?? "Nouvel arbre",
      fictif: false, // créé sur le terrain
    })
    .select("*")
    .single<LigneArbre>();
  if (error) throw error;

  // Sans nom fourni, on nomme l'arbre d'après son code, connu seulement après l'insertion.
  if (!entree.nom) {
    const nom = `Arbre ${code(data.numero)}`;
    const maj = await supabase.from("arbres").update({ nom }).eq("id", data.id);
    if (maj.error) throw maj.error;
    data.nom = nom;
  }
  return versArbre(data);
}

// ===========================================================================
// Visites (carnet de santé) et photos
// ===========================================================================
export const ORGANES = ["ensemble", "feuilles", "tronc", "zone"] as const;
export type Organe = (typeof ORGANES)[number];
export type StatutVisite = "a_analyser" | "a_valider" | "validee" | "erreur";
export type Contexte = { arrosage: "oui" | "non" | "ne_sait_pas"; travaux: "oui" | "non" | "ne_sait_pas" };
export type Photo = { organe: Organe; chemin: string; url: string | null };
export type Decision = {
  par: string;
  couleurRetenue: Couleur;
  actionsRetenues: string[];
  commentaire: string | null;
  a: string;
};

export type Visite = {
  id: string;
  arbreId: string;
  creeLe: string;
  statut: StatutVisite;
  photos: Photo[];
  contexte: Contexte;
  // L'analyse du Back IA est stockée telle quelle (colonne analyse_ia) : le Carnet ne l'interprète pas.
  analyse: unknown;
  corrections: unknown[];
  resultatFinal: unknown;
  decision: Decision | null;
  erreur: string | null;
};

type LigneVisite = {
  id: string;
  arbre_id: string;
  cree_le: string;
  statut: StatutVisite;
  photos: { organe: Organe; chemin: string }[];
  contexte: Contexte;
  analyse_ia: unknown;
  corrections: unknown[];
  resultat_final: unknown;
  decision: Decision | null;
  erreur: string | null;
};

const BUCKET = "photos";
const DUREE_URL_S = 600; // URL signée valable 10 minutes (ARCHITECTURE.md)

/** Crée des URL signées de courte durée pour une liste de chemins du bucket privé. */
async function urlsSignees(chemins: string[]): Promise<Map<string, string>> {
  if (chemins.length === 0) return new Map();
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrls(chemins, DUREE_URL_S);
  if (error) throw error;
  const urls = new Map<string, string>();
  for (const d of data) if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
  return urls;
}

function versVisite(l: LigneVisite, urls: Map<string, string>): Visite {
  return {
    id: l.id,
    arbreId: l.arbre_id,
    creeLe: l.cree_le,
    statut: l.statut,
    photos: l.photos.map((p) => ({ ...p, url: urls.get(p.chemin) ?? null })),
    contexte: l.contexte,
    analyse: l.analyse_ia,
    corrections: l.corrections,
    resultatFinal: l.resultat_final,
    decision: l.decision,
    erreur: l.erreur,
  };
}

async function lireLigneArbre(id: string): Promise<LigneArbre | null> {
  const { data, error } = await getSupabase().from("arbres").select("*").eq("id", id).maybeSingle<LigneArbre>();
  if (error) throw error;
  return data;
}

async function lireLigneVisite(arbreId: string, visiteId: string): Promise<LigneVisite | null> {
  const { data, error } = await getSupabase()
    .from("visites")
    .select("*")
    .eq("id", visiteId)
    .eq("arbre_id", arbreId)
    .maybeSingle<LigneVisite>();
  if (error) throw error;
  return data;
}

async function arbreAvecPhoto(l: LigneArbre): Promise<Arbre> {
  const arbre = versArbre(l);
  if (l.photo_principale) {
    arbre.photoPrincipale = (await urlsSignees([l.photo_principale])).get(l.photo_principale) ?? null;
  }
  return arbre;
}

/** Fiche d'un arbre + son carnet de santé (visites, la plus récente en premier). null si inconnu. */
export async function lireCarnet(id: string): Promise<{ arbre: Arbre; visites: Visite[] } | null> {
  const ligne = await lireLigneArbre(id);
  if (!ligne) return null;

  const { data, error } = await getSupabase()
    .from("visites")
    .select("*")
    .eq("arbre_id", id)
    .order("cree_le", { ascending: false })
    .returns<LigneVisite[]>();
  if (error) throw error;

  const urls = await urlsSignees(data.flatMap((v) => v.photos.map((p) => p.chemin)));
  return { arbre: await arbreAvecPhoto(ligne), visites: data.map((v) => versVisite(v, urls)) };
}

/**
 * Nouvelle visite : range les 4 photos dans le bucket privé, puis crée la ligne (statut a_analyser).
 * Renvoie null si l'arbre n'existe pas.
 */
export async function creerVisite(
  arbreId: string,
  photos: { organe: Organe; fichier: Blob }[],
  contexte: Contexte
): Promise<Visite | null> {
  if (!(await lireLigneArbre(arbreId))) return null;

  const supabase = getSupabase();
  const visiteId = crypto.randomUUID(); // connu avant l'envoi : il sert dans le chemin des photos
  const rangees: { organe: Organe; chemin: string }[] = [];

  try {
    for (const p of photos) {
      const chemin = `arbres/${arbreId}/visites/${visiteId}/${p.organe}.jpg`;
      const { error } = await supabase.storage.from(BUCKET).upload(chemin, p.fichier, { contentType: "image/jpeg" });
      if (error) throw error;
      rangees.push({ organe: p.organe, chemin });
    }

    const { data, error } = await supabase
      .from("visites")
      .insert({ id: visiteId, arbre_id: arbreId, photos: rangees, contexte })
      .select("*")
      .single<LigneVisite>();
    if (error) throw error;

    return versVisite(data, await urlsSignees(rangees.map((r) => r.chemin)));
  } catch (e) {
    // Pas de photos orphelines : si quelque chose échoue, on retire ce qui a déjà été envoyé.
    if (rangees.length > 0) await supabase.storage.from(BUCKET).remove(rangees.map((r) => r.chemin));
    throw e;
  }
}

export type MajVisite = {
  analyse?: unknown;
  corrections?: unknown[];
  resultatFinal?: unknown;
  statut?: Exclude<StatutVisite, "validee">; // « validee » passe uniquement par la route de validation
  erreur?: string;
};

/** Enregistre l'analyse, les corrections ou le résultat. "inconnue" / "validee" si refus. */
export async function majVisite(arbreId: string, visiteId: string, maj: MajVisite) {
  const ligne = await lireLigneVisite(arbreId, visiteId);
  if (!ligne) return "inconnue" as const;
  if (ligne.statut === "validee") return "validee" as const;

  const champs: Record<string, unknown> = {};
  if (maj.analyse !== undefined) champs.analyse_ia = maj.analyse;
  if (maj.corrections !== undefined) champs.corrections = maj.corrections;
  if (maj.resultatFinal !== undefined) champs.resultat_final = maj.resultatFinal;
  if (maj.erreur !== undefined) champs.erreur = maj.erreur;
  // Une analyse reçue sans statut explicite fait passer la visite « à valider ».
  champs.statut = maj.statut ?? (maj.analyse !== undefined ? "a_valider" : ligne.statut);

  const { data, error } = await getSupabase()
    .from("visites")
    .update(champs)
    .eq("id", visiteId)
    .select("*")
    .single<LigneVisite>();
  if (error) throw error;
  return versVisite(data, await urlsSignees(data.photos.map((p) => p.chemin)));
}

/** Cherche l'espèce dans l'analyse, quel que soit le format du Back IA (contrats.ts ou backend Python). */
function especeDepuisAnalyse(analyse: unknown): { espece: string | null; nomCommun: string | null } {
  const a = (analyse ?? {}) as {
    especeRetenue?: string;
    vision?: { identification?: { scientific_name?: string; common_name?: string } };
    diagnosis?: { species?: string };
  };
  return {
    espece: a.especeRetenue ?? a.vision?.identification?.scientific_name ?? a.diagnosis?.species ?? null,
    nomCommun: a.vision?.identification?.common_name ?? null,
  };
}

/**
 * Décision de l'agent : seul moment où l'état officiel de l'arbre change.
 * « L'IA propose, l'agent décide » : la couleur enregistrée est celle choisie par l'agent.
 */
export async function validerVisite(
  arbreId: string,
  visiteId: string,
  decision: Omit<Decision, "a"> & { espece?: string; nomCommun?: string }
) {
  const ligne = await lireLigneVisite(arbreId, visiteId);
  if (!ligne) return "inconnue" as const;
  if (ligne.statut === "validee") return "validee" as const;

  const supabase = getSupabase();
  const maintenant = new Date().toISOString();
  // La décision enregistrée ne garde que les champs du contrat (pas l'espèce, qui va sur l'arbre).
  const decisionComplete: Decision = {
    par: decision.par,
    couleurRetenue: decision.couleurRetenue,
    actionsRetenues: decision.actionsRetenues,
    commentaire: decision.commentaire,
    a: maintenant,
  };

  const { data: visite, error: e1 } = await supabase
    .from("visites")
    .update({ statut: "validee", decision: decisionComplete })
    .eq("id", visiteId)
    .select("*")
    .single<LigneVisite>();
  if (e1) throw e1;

  // Espèce : celle saisie par l'agent l'emporte sur celle proposée par l'IA.
  const proposee = especeDepuisAnalyse(ligne.analyse_ia);
  const espece = decision.espece ?? proposee.espece;
  const nomCommun = decision.nomCommun ?? proposee.nomCommun;
  const photoEnsemble = ligne.photos.find((p) => p.organe === "ensemble")?.chemin;

  const majArbre: Record<string, unknown> = {
    etat: decision.couleurRetenue,
    derniere_visite: ligne.cree_le,
  };
  if (espece) majArbre.espece = espece;
  if (nomCommun) majArbre.nom_commun = nomCommun;
  if (photoEnsemble) majArbre.photo_principale = photoEnsemble;

  const { data: arbre, error: e2 } = await supabase
    .from("arbres")
    .update(majArbre)
    .eq("id", arbreId)
    .select("*")
    .single<LigneArbre>();
  if (e2) throw e2;

  return {
    visite: versVisite(visite, await urlsSignees(visite.photos.map((p) => p.chemin))),
    arbre: await arbreAvecPhoto(arbre),
  };
}

/**
 * Pour l'analyse IA : la position de l'arbre et les photos d'une visite, téléchargées depuis le bucket privé.
 * null si la visite n'existe pas.
 */
export async function photosPourAnalyse(arbreId: string, visiteId: string) {
  const [arbre, visite] = await Promise.all([lireLigneArbre(arbreId), lireLigneVisite(arbreId, visiteId)]);
  if (!arbre || !visite) return null;

  const stockage = getSupabase().storage.from(BUCKET);
  const photos = await Promise.all(
    visite.photos.map(async (p) => {
      const { data, error } = await stockage.download(p.chemin);
      if (error) throw error;
      return { organe: p.organe, fichier: data };
    })
  );
  return { statut: visite.statut, lat: arbre.lat, lng: arbre.lng, photos };
}

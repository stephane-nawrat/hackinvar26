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

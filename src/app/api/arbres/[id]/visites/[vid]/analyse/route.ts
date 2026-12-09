// POST /api/arbres/:id/visites/:vid/analyse → fait analyser la visite par le Back IA (backend Python).
//
// Le serveur relit les 4 photos dans le bucket privé, les envoie au backend Python avec la position de l'arbre,
// puis enregistre sa réponse TELLE QUELLE dans la visite (statut « a_valider »). Le navigateur n'appelle jamais
// le backend Python directement : pas d'adresse ni de clé côté client, pas de blocage HTTPS → HTTP.
//
// Mode dégradé : si l'IA échoue, la visite passe en statut « erreur » avec un message lisible (503
// IA_INDISPONIBLE) ; l'agent peut quand même valider à la main.
import { z } from "zod";

import { majVisite, photosPourAnalyse } from "@/lib/carnet/depot";
import { erreur, erreurStockage } from "@/lib/carnet/erreurs";
import { analyserAvecBackendPython, IAIndisponible } from "@/lib/ia/backend-python";

// Secondes. 60 = maximum garanti sur l'offre gratuite de Vercel ; l'appel à l'IA s'arrête avant (55 s).
export const maxDuration = 60;

export async function POST(_request: Request, { params }: { params: Promise<{ id: string; vid: string }> }) {
  const { id, vid } = await params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(vid).success) {
    return erreur("VISITE_INCONNUE", "Visite introuvable.");
  }

  let donnees: Awaited<ReturnType<typeof photosPourAnalyse>>;
  try {
    donnees = await photosPourAnalyse(id, vid);
  } catch (e) {
    return erreurStockage(e);
  }
  if (!donnees) return erreur("VISITE_INCONNUE", "Visite introuvable.");
  if (donnees.statut === "validee") return erreur("DEJA_VALIDEE", "Cette visite est déjà validée.");

  try {
    const analyse = await analyserAvecBackendPython(donnees.photos, donnees.lat, donnees.lng);
    const visite = await majVisite(id, vid, { analyse });
    if (typeof visite === "string") return erreur("VISITE_INCONNUE", "Visite introuvable.");
    return Response.json({ visite });
  } catch (e) {
    if (!(e instanceof IAIndisponible)) return erreurStockage(e);
    // Mode dégradé : la visite reste enregistrée, avec la raison.
    await majVisite(id, vid, { statut: "erreur", erreur: e.message }).catch(() => undefined);
    return erreur("IA_INDISPONIBLE", `${e.message} La visite est enregistrée : validez-la à la main.`);
  }
}

// PATCH /api/arbres/:id/visites/:vid → enregistre l'analyse du Back IA, les corrections, le résultat final.
// Refusé (409) si la visite est déjà validée.
import { z } from "zod";

import { majVisite } from "@/lib/carnet/depot";
import { erreur, erreurStockage } from "@/lib/carnet/erreurs";

const MajVisite = z
  .object({
    // Analyse du Back IA : objet JSON stocké tel quel (le Carnet ne l'interprète pas).
    analyse: z.record(z.string(), z.unknown(), { error: "analyse doit être un objet JSON." }).optional(),
    corrections: z.array(z.unknown(), { error: "corrections doit être une liste." }).optional(),
    resultatFinal: z.unknown().optional(),
    statut: z
      .enum(["a_analyser", "a_valider", "erreur"], {
        error: "statut : a_analyser, a_valider ou erreur (la validation passe par …/validation).",
      })
      .optional(),
    erreur: z.string().max(500).optional(),
  })
  .refine((m) => Object.values(m).some((v) => v !== undefined), { error: "Aucun champ à mettre à jour." });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; vid: string }> }) {
  const { id, vid } = await params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(vid).success) {
    return erreur("VISITE_INCONNUE", "Visite introuvable.");
  }

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return erreur("REQUETE_INVALIDE", "Le corps de la requête doit être du JSON.");
  }
  const maj = MajVisite.safeParse(corps);
  if (!maj.success) return erreur("REQUETE_INVALIDE", maj.error.issues.map((i) => i.message).join(" "));

  try {
    const resultat = await majVisite(id, vid, maj.data);
    if (resultat === "inconnue") return erreur("VISITE_INCONNUE", "Visite introuvable.");
    if (resultat === "validee") return erreur("DEJA_VALIDEE", "Cette visite est déjà validée : elle ne peut plus être modifiée.");
    return Response.json({ visite: resultat });
  } catch (e) {
    return erreurStockage(e);
  }
}

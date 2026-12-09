// POST /api/arbres/:id/visites/:vid/validation → décision de l'agent.
// Seule route qui change l'état officiel de l'arbre (couleur sur la carte) : l'IA propose, l'agent décide.
import { z } from "zod";

import { validerVisite } from "@/lib/carnet/depot";
import { erreur, erreurStockage } from "@/lib/carnet/erreurs";

const Validation = z.object({
  par: z
    .string({ error: "Nom de l'agent obligatoire." })
    .trim()
    .min(1, { error: "Nom de l'agent obligatoire." })
    .max(80, { error: "Nom de l'agent trop long (80 caractères maximum)." }),
  couleurRetenue: z.enum(["vert", "orange", "rouge"], { error: "couleurRetenue : vert, orange ou rouge." }),
  actionsRetenues: z.array(z.string().max(120)).max(20).default([]),
  commentaire: z.string().trim().max(1000).nullable().default(null),
  // Extension : espèce corrigée par l'agent (mode dégradé si l'IA n'a pas pu l'identifier).
  espece: z.string().trim().min(1).max(120).optional(),
  nomCommun: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string; vid: string }> }) {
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
  const decision = Validation.safeParse(corps);
  if (!decision.success) return erreur("REQUETE_INVALIDE", decision.error.issues.map((i) => i.message).join(" "));

  try {
    const resultat = await validerVisite(id, vid, decision.data);
    if (resultat === "inconnue") return erreur("VISITE_INCONNUE", "Visite introuvable.");
    if (resultat === "validee") return erreur("DEJA_VALIDEE", "Cette visite est déjà validée.");
    return Response.json(resultat);
  } catch (e) {
    return erreurStockage(e);
  }
}

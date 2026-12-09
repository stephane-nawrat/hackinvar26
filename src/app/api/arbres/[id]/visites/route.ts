// POST /api/arbres/:id/visites — multipart : ensemble, feuilles, tronc, zone (JPEG) + contexte (JSON)
// Range les 4 photos dans le bucket privé et crée la visite (statut a_analyser).
import { z } from "zod";

import { creerVisite, ORGANES, type Organe } from "@/lib/carnet/depot";
import { erreur, erreurStockage } from "@/lib/carnet/erreurs";

const TAILLE_MAX = 1024 * 1024; // 1 Mo, comme la limite du bucket (le front compresse à 0,5 Mo)

const Reponse = z.enum(["oui", "non", "ne_sait_pas"], { error: "Réponse attendue : oui, non ou ne_sait_pas." });
const Contexte = z.object({
  arrosage: Reponse.default("ne_sait_pas"),
  travaux: Reponse.default("ne_sait_pas"),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return erreur("ARBRE_INCONNU", "Arbre introuvable.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return erreur("REQUETE_INVALIDE", "Envoi attendu en multipart/form-data (4 photos + contexte).");
  }

  // Les 4 photos sont obligatoires : chacune doit être un JPEG de 1 Mo maximum.
  const photos: { organe: Organe; fichier: Blob }[] = [];
  for (const organe of ORGANES) {
    const fichier = form.get(organe);
    if (!(fichier instanceof Blob) || fichier.size === 0) {
      return erreur("PHOTO_MANQUANTE", `Photo « ${organe} » manquante. Les 4 prises sont obligatoires.`);
    }
    if (fichier.type && fichier.type !== "image/jpeg") {
      return erreur("REQUETE_INVALIDE", `Photo « ${organe} » : format JPEG attendu.`);
    }
    if (fichier.size > TAILLE_MAX) {
      return erreur("REQUETE_INVALIDE", `Photo « ${organe} » trop lourde (1 Mo maximum) : compresser avant envoi.`);
    }
    photos.push({ organe, fichier });
  }

  let contexteBrut: unknown = {};
  const champ = form.get("contexte");
  if (typeof champ === "string" && champ.trim()) {
    try {
      contexteBrut = JSON.parse(champ);
    } catch {
      return erreur("REQUETE_INVALIDE", "Le champ contexte doit être du JSON.");
    }
  }
  const contexte = Contexte.safeParse(contexteBrut);
  if (!contexte.success) {
    return erreur("REQUETE_INVALIDE", contexte.error.issues.map((i) => i.message).join(" "));
  }

  try {
    const visite = await creerVisite(id, photos, contexte.data);
    return visite ? Response.json({ visite }, { status: 201 }) : erreur("ARBRE_INCONNU", "Arbre introuvable.");
  } catch (e) {
    return erreurStockage(e);
  }
}

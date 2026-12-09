// GET  /api/arbres            → tous les arbres (carte). Filtre optionnel : ?etat=rouge
// POST /api/arbres            → crée la carte d'identité d'un arbre trouvé sur le terrain
import { connection, type NextRequest } from "next/server";
import { z } from "zod";

import { creerArbre, listerArbres, type Etat } from "@/lib/carnet/depot";
import { erreur, erreurStockage } from "@/lib/carnet/erreurs";

const ETATS = ["vert", "orange", "rouge", "inconnu"] as const;

export async function GET(request: NextRequest) {
  await connection(); // toujours lire la base au moment de la requête (pas de réponse figée au build)

  const etat = request.nextUrl.searchParams.get("etat");
  if (etat && !ETATS.includes(etat as Etat)) {
    return erreur("REQUETE_INVALIDE", `État inconnu : ${etat}. Valeurs possibles : ${ETATS.join(", ")}.`);
  }
  try {
    const arbres = await listerArbres((etat as Etat) ?? undefined);
    return Response.json({ arbres });
  } catch (e) {
    return erreurStockage(e);
  }
}

// Messages en français : ils peuvent être affichés tels quels à l'agent (zod répond en anglais sinon).
const CreerArbre = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  nom: z
    .string({ error: "Le nom doit être un texte." })
    .trim()
    .min(1, { error: "Le nom ne peut pas être vide." })
    .max(120, { error: "Le nom ne doit pas dépasser 120 caractères." })
    .optional(),
  site: z
    .string({ error: "Le site doit être un texte." })
    .trim()
    .min(1, { error: "Le site ne peut pas être vide." })
    .max(80, { error: "Le site ne doit pas dépasser 80 caractères." })
    .optional(),
});

export async function POST(request: Request) {
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return erreur("REQUETE_INVALIDE", "Le corps de la requête doit être du JSON.");
  }

  const resultat = CreerArbre.safeParse(corps);
  if (!resultat.success) {
    const gps = resultat.error.issues.some((i) => i.path[0] === "lat" || i.path[0] === "lng");
    return gps
      ? erreur("GPS_INVALIDE", "Position GPS invalide : lat entre -90 et 90, lng entre -180 et 180.")
      : erreur("REQUETE_INVALIDE", resultat.error.issues.map((i) => i.message).join(" "));
  }

  try {
    const arbre = await creerArbre(resultat.data);
    return Response.json({ arbre }, { status: 201 });
  } catch (e) {
    return erreurStockage(e);
  }
}

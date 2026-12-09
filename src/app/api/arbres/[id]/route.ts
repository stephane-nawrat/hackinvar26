// GET /api/arbres/:id → fiche de l'arbre + carnet de santé (visites, photos en URL signées 10 min)
import { connection } from "next/server";
import { z } from "zod";

import { lireCarnet } from "@/lib/carnet/depot";
import { erreur, erreurStockage } from "@/lib/carnet/erreurs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return erreur("ARBRE_INCONNU", "Arbre introuvable.");

  try {
    const carnet = await lireCarnet(id);
    return carnet ? Response.json(carnet) : erreur("ARBRE_INCONNU", "Arbre introuvable.");
  } catch (e) {
    return erreurStockage(e);
  }
}

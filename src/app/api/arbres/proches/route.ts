// GET /api/arbres/proches?lat=43.31&lng=6.63 → arbres à moins de 15 m, du plus proche au plus lointain.
// Sert à l'anti-doublon : « C'est celui-ci » ou « Nouvel arbre ».
import { connection, type NextRequest } from "next/server";

import { arbresProches } from "@/lib/carnet/depot";
import { erreur, erreurStockage } from "@/lib/carnet/erreurs";

export async function GET(request: NextRequest) {
  await connection();

  const params = request.nextUrl.searchParams;
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  const valide =
    params.has("lat") && params.has("lng") && Number.isFinite(lat) && Number.isFinite(lng) &&
    Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (!valide) {
    return erreur("GPS_INVALIDE", "Paramètres lat et lng obligatoires et valides, ex. ?lat=43.31&lng=6.63");
  }

  try {
    return Response.json({ arbres: await arbresProches(lat, lng) });
  } catch (e) {
    return erreurStockage(e);
  }
}

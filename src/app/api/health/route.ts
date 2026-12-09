// GET /api/health — vérifie que le serveur parle bien à Supabase (base + stockage).
// Critère de fin de l'étape 2 du guide : lire la table arbres sans erreur.
import { connection } from "next/server";

import { getSupabase } from "@/lib/carnet/supabase";

export async function GET() {
  // Avec cacheComponents, une route GET peut être pré-calculée au build.
  // connection() force l'exécution à chaque requête : on veut l'état réel de la base.
  await connection();

  try {
    const supabase = getSupabase();

    // head: true → on ne récupère aucune ligne, seulement le nombre (requête légère).
    const [arbres, visites, bucket] = await Promise.all([
      supabase.from("arbres").select("id", { count: "exact", head: true }),
      supabase.from("visites").select("id", { count: "exact", head: true }),
      supabase.storage.getBucket("photos"),
    ]);

    // Pour chaque vérification, on dit laquelle échoue et pourquoi (message, code, détails).
    const echecs = Object.entries({ arbres: arbres.error, visites: visites.error, bucket: bucket.error })
      .filter(([, err]) => err)
      .map(([cible, err]) => ({ cible, ...decrireErreur(err) }));
    if (echecs.length > 0) {
      return Response.json({ ok: false, echecs }, { status: 500 });
    }

    return Response.json({
      ok: true,
      base: { arbres: arbres.count, visites: visites.count },
      stockage: { bucket: bucket.data?.name, public: bucket.data?.public },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Erreur inconnue";
    return Response.json({ ok: false, echecs: [{ cible: "configuration", message }] }, { status: 500 });
  }
}

// Les erreurs Supabase n'ont pas toutes la même forme : on récupère ce qui existe.
function decrireErreur(err: unknown) {
  const e = (err ?? {}) as { message?: string; code?: string; details?: string; hint?: string; status?: number; statusCode?: string };
  return {
    message: e.message || "(message vide)",
    code: e.code ?? e.statusCode ?? e.status ?? null,
    details: e.details || e.hint || null,
  };
}

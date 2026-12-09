// Réponses d'erreur du Back Carnet, au format ErreurApi d'ARCHITECTURE.md :
// { erreur: { code, message } } — message en français, montrable à l'agent.
import "server-only";

export type CodeErreur =
  | "REQUETE_INVALIDE"
  | "GPS_INVALIDE"
  | "ARBRE_INCONNU"
  | "STOCKAGE_ERREUR"
  | "ERREUR_INTERNE";

const STATUT: Record<CodeErreur, number> = {
  REQUETE_INVALIDE: 400,
  GPS_INVALIDE: 400,
  ARBRE_INCONNU: 404,
  STOCKAGE_ERREUR: 500,
  ERREUR_INTERNE: 500,
};

export function erreur(code: CodeErreur, message: string) {
  return Response.json({ erreur: { code, message } }, { status: STATUT[code] });
}

/** Erreur venant de Supabase : on journalise le détail côté serveur, on renvoie un message simple. */
export function erreurStockage(e: unknown) {
  console.error("[carnet] erreur Supabase :", e);
  return erreur("STOCKAGE_ERREUR", "La base de données ne répond pas. Réessayez dans un instant.");
}

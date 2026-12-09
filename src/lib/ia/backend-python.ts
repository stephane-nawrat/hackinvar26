// Pont vers le Back IA Python (backend/arbor-ia-backend, FastAPI) : SEUL endroit de Next.js qui l'appelle.
// Côté serveur uniquement : l'adresse du backend ne doit pas apparaître dans le navigateur.
import "server-only";

// Adresse du backend Python (variable serveur, pas de NEXT_PUBLIC_). Par défaut : lancé en local sur le port 8000.
const IA_URL = process.env.IA_URL ?? "http://localhost:8000";
// L'analyse (vision + météo + prédiction + rapport) peut prendre plusieurs dizaines de secondes.
// 55 s : juste sous la durée maximale de la route (60 s sur Vercel), pour répondre proprement en mode dégradé.
const DELAI_MS = 55_000;

export class IAIndisponible extends Error {}

/** Envoie les photos et la position au backend Python ; renvoie sa réponse JSON telle quelle. */
export async function analyserAvecBackendPython(
  photos: { organe: string; fichier: Blob }[],
  lat: number,
  lng: number
): Promise<Record<string, unknown>> {
  const form = new FormData();
  for (const p of photos) form.append("files", p.fichier, `${p.organe}.jpg`);
  form.append("latitude", String(lat));
  form.append("longitude", String(lng));

  let reponse: Response;
  try {
    reponse = await fetch(`${IA_URL}/api/analysis`, { method: "POST", body: form, signal: AbortSignal.timeout(DELAI_MS) });
  } catch (e) {
    const delai = e instanceof Error && e.name === "TimeoutError";
    throw new IAIndisponible(
      delai ? "L'analyse IA a dépassé le délai d'attente." : "Le service d'analyse IA est injoignable pour le moment."
    );
  }
  const corps = await reponse.json().catch(() => null);
  if (!reponse.ok || !corps || typeof corps !== "object") {
    throw new IAIndisponible(`Le service d'analyse IA a répondu par une erreur (HTTP ${reponse.status}).`);
  }
  return corps as Record<string, unknown>;
}

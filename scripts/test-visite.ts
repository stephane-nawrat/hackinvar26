// scripts/test-visite.ts — teste l'enregistrement d'une visite (Back Carnet), avec ou sans IA.
//
// 1. Test du parcours complet, par l'API (le serveur doit tourner : npm run dev) :
//      npx tsx scripts/test-visite.ts
//    crée un arbre de test → visite avec 4 photos → analyse simulée (format backend Python)
//    → validation par l'agent → affiche le lien de la fiche.
//    Autre serveur : BASE_URL=https://… npx tsx scripts/test-visite.ts
//
// 1 bis. Test RÉEL avec le backend Python (lancé sur le port 8000, avec la clé OpenAI) :
//      npx tsx scripts/test-visite.ts --ia
//      PHOTOS=/chemin/vers/dossier npx tsx scripts/test-visite.ts --ia
//    Les photos sont envoyées au backend Python, sa vraie réponse est enregistrée dans la visite.
//    PHOTOS : dossier contenant ensemble.jpg, feuilles.jpg, tronc.jpg, zone.jpg (JPEG ≤ 1 Mo chacune).
//    Sans PHOTOS : les aplats de couleur de scripts/fixtures/photos (l'IA n'en tirera rien d'utile).
//    Autre adresse pour le backend : IA_URL=http://… (par défaut http://localhost:8000).
//
// 2. Nettoyage des données de test (accès direct à Supabase) :
//      npx tsx --env-file=.env.local scripts/test-visite.ts --nettoyer             → liste, ne supprime rien
//      npx tsx --env-file=.env.local scripts/test-visite.ts --nettoyer --confirmer → supprime arbres + visites + photos
//    Seuls les arbres terrain (fictif = false) dont le site est « Test » ou « Test automatique » sont concernés.
//
// Le matériel de test est dans scripts/fixtures/ : 4 petites photos JPEG et une analyse d'exemple.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const IA_URL = process.env.IA_URL ?? "http://localhost:8000";
const FIXTURES = join(process.cwd(), "scripts", "fixtures");
const DOSSIER_PHOTOS = process.env.PHOTOS ?? join(FIXTURES, "photos");
const AVEC_IA = process.argv.includes("--ia");

// Urgence proposée par le backend Python → couleur du Carnet
const COULEUR: Record<string, "vert" | "orange" | "rouge"> = { green: "vert", orange: "orange", red: "rouge" };
const ORGANES = ["ensemble", "feuilles", "tronc", "zone"] as const;
const SITE_TEST = "Test automatique";
const SITES_TEST = ["Test", SITE_TEST];

// ---------------------------------------------------------------------------
// Appels à l'API, avec un message clair si une étape échoue
// ---------------------------------------------------------------------------
async function appeler<T>(etape: string, chemin: string, init: RequestInit, attendu: number): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch(`${BASE_URL}${chemin}`, init);
  } catch {
    throw new Error(`${etape} : serveur injoignable sur ${BASE_URL}. Lancer d'abord « npm run dev ».`);
  }
  const corps = await reponse.json().catch(() => null);
  if (reponse.status !== attendu) {
    throw new Error(`${etape} : HTTP ${reponse.status} au lieu de ${attendu}\n${JSON.stringify(corps, null, 2)}`);
  }
  return corps as T;
}

const json = (corps: unknown): RequestInit => ({
  headers: { "content-type": "application/json" },
  body: JSON.stringify(corps),
});

/** Envoie les photos au backend Python, comme le fera le Front. Renvoie sa réponse brute. */
async function analyserAvecIA(photos: { organe: string; octets: Uint8Array<ArrayBuffer> }[], lat: number, lng: number) {
  const form = new FormData();
  for (const p of photos) form.append("files", new Blob([p.octets], { type: "image/jpeg" }), `${p.organe}.jpg`);
  form.append("latitude", String(lat));
  form.append("longitude", String(lng));

  let reponse: Response;
  try {
    reponse = await fetch(`${IA_URL}/api/analysis`, { method: "POST", body: form });
  } catch {
    throw new Error(`backend Python injoignable sur ${IA_URL}. Le lancer : uvicorn app.main:app --port 8000`);
  }
  const corps = await reponse.json().catch(() => null);
  if (!reponse.ok) throw new Error(`backend Python : HTTP ${reponse.status}\n${JSON.stringify(corps, null, 2)}`);
  return corps as Record<string, unknown> & { decision?: { urgency?: string; summary?: string } | null };
}

async function tester() {
  console.log(`Test du parcours d'enregistrement sur ${BASE_URL}${AVEC_IA ? ` avec l'IA (${IA_URL})` : " (analyse simulée)"}`);
  console.log(`Photos : ${DOSSIER_PHOTOS}\n`);
  const LAT = 43.3105;
  const LNG = 6.6345;
  const photos = await Promise.all(
    // Uint8Array : format d'octets accepté par Blob (un Buffer Node ne l'est pas pour TypeScript)
    ORGANES.map(async (organe) => ({ organe, octets: new Uint8Array(await readFile(join(DOSSIER_PHOTOS, `${organe}.jpg`))) }))
  );

  // 1. Arbre de test (site « Test automatique » : repérable par --nettoyer)
  const { arbre } = await appeler<{ arbre: { id: string; code: string } }>(
    "1. Création de l'arbre",
    "/api/arbres",
    { method: "POST", ...json({ lat: LAT, lng: LNG, site: SITE_TEST }) },
    201
  );
  console.log(`✓ 1. Arbre créé : ${arbre.code}`);

  // 2. Visite : les 4 photos en multipart + le contexte
  const form = new FormData();
  for (const p of photos) form.append(p.organe, new Blob([p.octets], { type: "image/jpeg" }), `${p.organe}.jpg`);
  form.append("contexte", JSON.stringify({ arrosage: "oui", travaux: "non" }));
  const { visite } = await appeler<{ visite: { id: string; statut: string; photos: unknown[] } }>(
    "2. Envoi de la visite",
    `/api/arbres/${arbre.id}/visites`,
    { method: "POST", body: form },
    201
  );
  console.log(`✓ 2. Visite enregistrée : ${visite.photos.length} photos, statut « ${visite.statut} »`);

  // 3. Analyse : vraie réponse du backend Python (--ia), ou réponse simulée au même format
  let analyse: Record<string, unknown> & { decision?: { urgency?: string; summary?: string } | null };
  if (AVEC_IA) {
    const debut = Date.now();
    try {
      analyse = await analyserAvecIA(photos, LAT, LNG);
    } catch (e) {
      // Mode dégradé : la visite reste enregistrée, avec une erreur lisible.
      const message = e instanceof Error ? e.message : String(e);
      await appeler("3. Signalement de l'erreur IA", `/api/arbres/${arbre.id}/visites/${visite.id}`,
        { method: "PATCH", ...json({ statut: "erreur", erreur: message.slice(0, 500) }) }, 200);
      throw new Error(`3. Analyse IA : ${message}\n   (visite enregistrée en statut « erreur », visible sur la fiche)`);
    }
    console.log(`✓ 3a. Réponse du backend Python en ${((Date.now() - debut) / 1000).toFixed(1)} s`);
  } else {
    analyse = JSON.parse(await readFile(join(FIXTURES, "analyse-python.json"), "utf8"));
  }
  const maj = await appeler<{ visite: { statut: string } }>(
    "3. Enregistrement de l'analyse",
    `/api/arbres/${arbre.id}/visites/${visite.id}`,
    { method: "PATCH", ...json({ analyse }) },
    200
  );
  console.log(`✓ 3. Analyse enregistrée (${AVEC_IA ? "vraie réponse IA" : "simulée, sans IA"}) : statut « ${maj.visite.statut} »`);

  // 4. Décision de l'agent : seul moment où l'état de l'arbre change.
  //    Ici l'« agent » du script reprend la couleur proposée par l'IA (vert si aucune proposition).
  const proposee = analyse.decision?.urgency;
  const couleurRetenue = (proposee && COULEUR[proposee]) || "vert";
  if (AVEC_IA) console.log(`  Urgence proposée par l'IA : ${proposee ?? "aucune"} → couleur retenue par l'agent : ${couleurRetenue}`);
  const validation = await appeler<{ arbre: { etat: string; espece: string | null } }>(
    "4. Validation",
    `/api/arbres/${arbre.id}/visites/${visite.id}/validation`,
    { method: "POST", ...json({ par: "Script de test", couleurRetenue, commentaire: "Validation automatique" }) },
    200
  );
  console.log(`✓ 4. Visite validée : arbre « ${validation.arbre.etat} », espèce ${validation.arbre.espece ?? "non identifiée"}`);

  // 5. Une seconde validation doit être refusée
  await appeler(
    "5. Double validation refusée",
    `/api/arbres/${arbre.id}/visites/${visite.id}/validation`,
    { method: "POST", ...json({ par: "Script de test", couleurRetenue: "rouge" }) },
    409
  );
  console.log("✓ 5. Seconde validation bien refusée (409)");

  console.log(`\nTout est bon. Fiche : ${BASE_URL}/carnet/${arbre.id}`);
  console.log("Pour effacer les données de test : npx tsx --env-file=.env.local scripts/test-visite.ts --nettoyer");
}

// ---------------------------------------------------------------------------
// Nettoyage : arbres de test + leurs visites (cascade) + leurs photos dans le bucket
// ---------------------------------------------------------------------------
async function nettoyer(confirmer: boolean) {
  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) {
    throw new Error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY manquent : lancer avec --env-file=.env.local");
  }
  const supabase = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: arbres, error } = await supabase
    .from("arbres")
    .select("id, numero, nom, site")
    .eq("fictif", false)
    .in("site", SITES_TEST);
  if (error) throw error;
  if (arbres.length === 0) {
    console.log("Aucune donnée de test à nettoyer.");
    return;
  }

  const ids = arbres.map((a) => a.id);
  const { data: visites, error: e2 } = await supabase.from("visites").select("photos").in("arbre_id", ids);
  if (e2) throw e2;
  const photos = visites.flatMap((v) => (v.photos as { chemin: string }[]).map((p) => p.chemin));

  console.log(`${arbres.length} arbre(s) de test, ${visites.length} visite(s), ${photos.length} photo(s) :`);
  for (const a of arbres) console.log(`  - SMX-${String(a.numero).padStart(4, "0")} · ${a.nom} (site « ${a.site} »)`);

  if (!confirmer) {
    console.log("\nEssai à blanc : rien n'a été supprimé. Ajouter --confirmer pour supprimer définitivement.");
    return;
  }

  // Photos d'abord : une fois les visites supprimées, on ne connaîtrait plus leurs chemins.
  if (photos.length > 0) {
    const { error: e3 } = await supabase.storage.from("photos").remove(photos);
    if (e3) throw e3;
  }
  const { error: e4 } = await supabase.from("arbres").delete().in("id", ids); // visites supprimées en cascade
  if (e4) throw e4;
  console.log(`\nSupprimé : ${arbres.length} arbre(s), ${visites.length} visite(s), ${photos.length} photo(s).`);
}

// tsx exécute ce fichier en CommonJS (pas de "type": "module") : await uniquement dans une fonction.
const action = process.argv.includes("--nettoyer")
  ? nettoyer(process.argv.includes("--confirmer"))
  : tester();
action.catch((e) => {
  console.error(`\n✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

// scripts/seed.ts — base d'arbres FICTIFS pour la carte de démo (Back Carnet).
//
// Lancement :
//   npx tsx --env-file=.env.local scripts/seed.ts            → essai à blanc : affiche, n'écrit rien
//   npx tsx --env-file=.env.local scripts/seed.ts --ecrire   → insère les arbres dans Supabase
//   npx tsx --env-file=.env.local scripts/seed.ts --ecrire --reset
//                                                             → supprime d'abord les arbres fictifs existants
//
// Seuls des arbres marqués fictif = true sont créés ou supprimés : un arbre créé sur le terrain
// (fictif = false) n'est jamais touché.
//
// Les visites de démo seront ajoutées quand contrats.ts fixera le format de l'analyse.
//
// Ce script n'importe pas src/lib/carnet/supabase.ts : ce fichier est réservé au serveur Next
// (import "server-only"). On crée ici un client équivalent.
import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Données de départ — coordonnées APPROXIMATIVES (reprises du guide), à ajuster sur la carte
// ---------------------------------------------------------------------------
type Espece = { espece: string; nomCommun: string };

const PALMIER_CANARIES: Espece = { espece: "Phoenix canariensis", nomCommun: "Palmier des Canaries" };
const PALMIER_MEXIQUE: Espece = { espece: "Washingtonia robusta", nomCommun: "Palmier du Mexique" };
const PIN_PARASOL: Espece = { espece: "Pinus pinea", nomCommun: "Pin parasol" };
const PIN_MARITIME: Espece = { espece: "Pinus pinaster", nomCommun: "Pin maritime" };
const PLATANE: Espece = { espece: "Platanus x hispanica", nomCommun: "Platane" };
const MICOCOULIER: Espece = { espece: "Celtis australis", nomCommun: "Micocoulier" };
const OLIVIER: Espece = { espece: "Olea europaea", nomCommun: "Olivier" };

const SITES = [
  { site: "Front de mer", lat: 43.3075, lng: 6.6395, n: 30, especes: [PALMIER_CANARIES, PALMIER_MEXIQUE] },
  { site: "Parc", lat: 43.311, lng: 6.633, n: 20, especes: [PIN_PARASOL, PLATANE, MICOCOULIER] },
  { site: "École", lat: 43.3135, lng: 6.638, n: 12, especes: [PLATANE, MICOCOULIER, OLIVIER] },
  { site: "Parking", lat: 43.309, lng: 6.629, n: 15, especes: [PIN_PARASOL, OLIVIER] },
  { site: "Cimetière", lat: 43.316, lng: 6.631, n: 10, especes: [PIN_MARITIME, OLIVIER] },
];

// Répartition des états (cadrage) : une dizaine en orange, deux ou trois en rouge, le reste au vert.
// Nombres fixes plutôt que des pourcentages : un tirage au hasard pouvait donner 7 rouges.
const NB_ROUGE = 3;
const NB_ORANGE = 10;

// ---------------------------------------------------------------------------
// Hasard reproductible : le même « graine » donne toujours les mêmes arbres,
// donc la carte de démo est identique à chaque reset.
// ---------------------------------------------------------------------------
function generateur(graine: number) {
  return () => {
    graine |= 0;
    graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hasard = generateur(2026);
const tirer = <T,>(liste: T[]) => liste[Math.floor(hasard() * liste.length)];

// ---------------------------------------------------------------------------
// Construction des lignes (noms de colonnes = schéma supabase/schema.sql)
// ---------------------------------------------------------------------------
const arbres = SITES.flatMap((s) =>
  Array.from({ length: s.n }, (_, i) => {
    const e = tirer(s.especes);
    return {
      nom: `${e.nomCommun} · ${s.site} n°${i + 1}`,
      espece: e.espece,
      nom_commun: e.nomCommun,
      site: s.site,
      // ± ~100 m autour du point central du site
      lat: s.lat + (hasard() - 0.5) * 0.002,
      lng: s.lng + (hasard() - 0.5) * 0.003,
      etat: "vert" as "vert" | "orange" | "rouge",
      fictif: true,
    };
  })
);

// On mélange l'ordre des arbres (mélange de Fisher-Yates), puis les premiers passent en rouge,
// les suivants en orange : les arbres concernés sont répartis au hasard entre les sites.
const ordre = arbres.map((_, i) => i);
for (let i = ordre.length - 1; i > 0; i--) {
  const j = Math.floor(hasard() * (i + 1));
  [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
}
ordre.slice(0, NB_ROUGE).forEach((i) => (arbres[i].etat = "rouge"));
ordre.slice(NB_ROUGE, NB_ROUGE + NB_ORANGE).forEach((i) => (arbres[i].etat = "orange"));

const compte = (valeur: string) => arbres.filter((a) => a.etat === valeur).length;
console.log(
  `${arbres.length} arbres fictifs préparés : ${compte("vert")} vert, ${compte("orange")} orange, ${compte("rouge")} rouge`
);
for (const s of SITES) console.log(`  - ${s.site} : ${s.n}`);

// ---------------------------------------------------------------------------
// Écriture dans Supabase (seulement avec --ecrire)
// Dans une fonction async : sans "type": "module" dans package.json, tsx exécute ce fichier
// en CommonJS, qui refuse un await en dehors d'une fonction.
// ---------------------------------------------------------------------------
async function main() {
  const ecrire = process.argv.includes("--ecrire");
  const reset = process.argv.includes("--reset");

  if (!ecrire) {
    console.log("\nEssai à blanc : rien n'a été écrit. Relancer avec --ecrire pour insérer.");
    return;
  }

  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) {
    console.error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY manquent : lancer avec --env-file=.env.local");
    process.exit(1);
  }
  const supabase = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });

  // Garde-fou : on ne double pas la base fictive par erreur.
  const { count, error: erreurCompte } = await supabase
    .from("arbres")
    .select("id", { count: "exact", head: true })
    .eq("fictif", true);
  if (erreurCompte) {
    console.error("Lecture impossible :", erreurCompte.message || erreurCompte);
    process.exit(1);
  }

  if ((count ?? 0) > 0) {
    if (!reset) {
      console.error(`${count} arbres fictifs existent déjà. Relancer avec --reset pour les remplacer.`);
      process.exit(1);
    }
    // Supprime uniquement les arbres fictifs (leurs visites partent avec, on delete cascade).
    const { error } = await supabase.from("arbres").delete().eq("fictif", true);
    if (error) {
      console.error("Suppression impossible :", error.message || error);
      process.exit(1);
    }
    console.log(`${count} anciens arbres fictifs supprimés.`);
  }

  const { error } = await supabase.from("arbres").insert(arbres);
  if (error) {
    console.error("Insertion impossible :", error.message || error);
    process.exit(1);
  }
  console.log(`${arbres.length} arbres fictifs insérés.`);
}

main().catch((e) => {
  console.error("Erreur inattendue :", e);
  process.exit(1);
});

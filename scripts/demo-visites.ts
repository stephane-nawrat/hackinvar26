// scripts/demo-visites.ts — crée les 3 visites de démonstration (palmier rouge, pin orange, platane vert).
//
// Lancement (le serveur doit tourner : npm run dev) :
//   npx tsx scripts/demo-visites.ts
//   npx tsx --env-file=.env.local scripts/demo-visites.ts --refaire   → supprime d'abord les visites de démo
//
// Pour chaque cas, le script choisit un arbre FICTIF de la base de démo (scripts/seed.ts), envoie 4 photos
// d'illustration (public/samples/demo/, crédits dans CREDITS.md), enregistre une analyse rédigée à la main au format
// du backend Python, puis valide avec la décision de l'agent. Tout passe par l'API, comme le fera le Front.
//
// Les analyses sont marquées « Démonstration » : ce ne sont PAS des résultats d'IA. Elles respectent les règles
// métier (aucun produit, aucun abattage, formulations prudentes, escalade vers l'expert).
// Un arbre qui a déjà une visite est ignoré : relancer le script ne crée pas de doublon.
// --refaire ne supprime que les visites marquées « Démonstration » (et leurs photos), jamais une autre visite.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const DOSSIER = join(process.cwd(), "public", "samples", "demo");
const ORGANES = ["ensemble", "feuilles", "tronc", "zone"] as const;
const MARQUE = "Démonstration :";
const AVERTISSEMENT =
  `${MARQUE} analyse rédigée à la main (pas un résultat d'IA), photos d'illustration sous licence libre ` +
  "(voir public/samples/demo/CREDITS.md).";

type ArbreResume = { id: string; code: string; nom: string; espece: string | null; etat: string; lat: number; lng: number };

type Hypothese = {
  name: string;
  category: "pest" | "fungal" | "bacterial" | "environmental" | "physiological" | "other";
  confidence: "low" | "medium" | "high";
  severity: "low" | "moderate" | "high" | "critical";
  description: string;
  supporting_evidence: string[];
  contradictory_evidence: string[];
  confirmation_required: string[];
};

type Cas = {
  dossier: string;
  espece: string;
  etatPrefere: string;
  nomCommun: string;
  contexte: { arrosage: "oui" | "non" | "ne_sait_pas"; travaux: "oui" | "non" | "ne_sait_pas" };
  urgence: "green" | "orange" | "red";
  couleur: "vert" | "orange" | "rouge";
  resumeVision: string;
  qualite: string[];
  questions: string[];
  resume: string;
  hypotheses: Hypothese[];
  traitement: {
    treatment_required: "yes" | "no" | "to_confirm";
    treatment_type: "none" | "monitoring" | "maintenance" | "preventive" | "specialist_assessment";
    objective: string;
    recommended_actions: string[];
  };
  suivi: { next_inspection_days: number; observations_to_collect: string[]; warning_signs: string[] };
  sources: { id: string; name: string; source: string }[];
  decision: { commentaire: string; actions: string[] };
};

const CAS: Cas[] = [
  {
    dossier: "palmier",
    espece: "Phoenix canariensis",
    etatPrefere: "rouge",
    nomCommun: "Palmier des Canaries",
    contexte: { arrosage: "non", travaux: "non" },
    urgence: "red",
    couleur: "rouge",
    resumeVision:
      "Couronne affaissée en parapluie, palmes centrales desséchées, nombreuses palmes mortes tombées au pied du stipe.",
    qualite: ["Ciel blanc derrière la couronne : détail des palmes centrales limité."],
    questions: [
      "Y a-t-il des perforations ou de la sciure à la base des palmes ?",
      "Des fibres mâchées ou un écoulement brunâtre sont-ils visibles au cœur de la couronne ?",
      "D'autres palmiers du secteur présentent-ils les mêmes symptômes ?",
    ],
    resume:
      "Couronne effondrée « en parapluie », palmes centrales sèches et palmes mortes au sol : ces symptômes sont " +
      "compatibles avec une attaque de charançon rouge du palmier, sans pouvoir l'affirmer sur photo. Risque de chute " +
      "de palmes sur un lieu de passage. Sécuriser la zone sous la couronne et alerter le service compétent ; " +
      "confirmation par un expert indispensable.",
    hypotheses: [
      {
        name: "Charançon rouge du palmier (suspicion)",
        category: "pest",
        confidence: "medium",
        severity: "critical",
        description: "Attaque avancée possible : la couronne s'affaisse quand le cœur du palmier est détruit.",
        supporting_evidence: [
          "Couronne asymétrique et affaissée « en parapluie » (photo ensemble)",
          "Palmes centrales desséchées (photo feuilles)",
          "Nombreuses palmes mortes au sol (photo zone)",
        ],
        contradictory_evidence: ["Aucune perforation ni fibre mâchée visible sur ces photos"],
        confirmation_required: ["Inspection du cœur de la couronne par un expert", "Recherche de galeries et de larves"],
      },
      {
        name: "Stress hydrique sévère",
        category: "environmental",
        confidence: "low",
        severity: "moderate",
        description: "Un manque d'eau prolongé dessèche les palmes, en commençant par les plus anciennes.",
        supporting_evidence: ["Palmes sèches", "Pas d'arrosage récent signalé"],
        contradictory_evidence: ["Le dessèchement touche les palmes centrales, ce qui est atypique d'un simple stress"],
        confirmation_required: ["Historique d'arrosage et état du sol"],
      },
      {
        name: "Taille sévère ou blessure ancienne",
        category: "physiological",
        confidence: "low",
        severity: "low",
        description: "Une taille trop forte peut affaiblir la couronne.",
        supporting_evidence: ["Palmes coupées au pied de l'arbre"],
        contradictory_evidence: ["Effondrement de la couronne non expliqué par une taille"],
        confirmation_required: ["Date et nature de la dernière intervention de taille"],
      },
    ],
    traitement: {
      treatment_required: "to_confirm",
      treatment_type: "specialist_assessment",
      objective: "Protéger les usagers et confirmer le diagnostic avant toute décision.",
      recommended_actions: [
        "Baliser et sécuriser la zone sous la couronne",
        "Alerter le service compétent",
        "Faire réaliser une expertise par un professionnel habilité",
      ],
    },
    suivi: {
      next_inspection_days: 2,
      observations_to_collect: ["Photo rapprochée de la base des palmes", "État des palmiers voisins"],
      warning_signs: ["Chute de palmes", "Basculement du bourgeon terminal"],
    },
    sources: [
      { id: "D001", name: "Charançon rouge du palmier", source: "https://gd.eppo.int/taxon/RHYCFE" },
    ],
    decision: {
      commentaire: "Zone sécurisée, service compétent prévenu. Expertise demandée avant toute intervention.",
      actions: ["securiser_zone", "alerter_service_competent", "expertise"],
    },
  },
  {
    dossier: "pin",
    espece: "Pinus pinea",
    etatPrefere: "orange",
    nomCommun: "Pin parasol",
    contexte: { arrosage: "non", travaux: "ne_sait_pas" },
    urgence: "orange",
    couleur: "orange",
    resumeVision:
      "Rameaux noircis (fumagine), aiguilles en partie desséchées, vigueur réduite sur les jeunes pousses.",
    qualite: ["Vue d'ensemble prise sur un jeune sujet : port général du houppier peu visible."],
    questions: [
      "Des insectes bombés, bruns ou noirs, sont-ils visibles sur les rameaux ?",
      "Le sol ou le mobilier sous l'arbre est-il collant (miellat) ?",
      "Les pins voisins sont-ils touchés ?",
    ],
    resume:
      "Rameaux couverts de fumagine et aiguilles en partie desséchées : symptômes compatibles avec la cochenille " +
      "tortue du pin, organisme réglementé. Contrôle rapproché à programmer et signalement au service compétent ; " +
      "toute intervention relève d'un prestataire habilité, après validation par un expert.",
    hypotheses: [
      {
        name: "Cochenille tortue du pin (suspicion)",
        category: "pest",
        confidence: "medium",
        severity: "high",
        description: "La fumagine noire se développe sur le miellat rejeté par la cochenille.",
        supporting_evidence: [
          "Fumagine noire sur les rameaux (photos zone et feuilles)",
          "Aiguilles rougies ou desséchées sur les jeunes pousses",
        ],
        contradictory_evidence: ["Insectes non distinguables sur ces photos"],
        confirmation_required: ["Observation rapprochée des rameaux", "Prélèvement pour identification si nécessaire"],
      },
      {
        name: "Stress hydrique",
        category: "environmental",
        confidence: "low",
        severity: "moderate",
        description: "Un manque d'eau aggrave le dessèchement des aiguilles et affaiblit le pin.",
        supporting_evidence: ["Aiguilles desséchées", "Pas d'arrosage récent signalé"],
        contradictory_evidence: ["N'explique pas la fumagine noire"],
        confirmation_required: ["Historique d'arrosage et météo récente"],
      },
      {
        name: "Autre insecte piqueur-suceur (pucerons)",
        category: "pest",
        confidence: "low",
        severity: "moderate",
        description: "D'autres insectes produisent aussi du miellat et de la fumagine.",
        supporting_evidence: ["Présence de fumagine"],
        contradictory_evidence: ["Contexte local : la cochenille tortue est l'hypothèse la plus fréquente sur pin parasol"],
        confirmation_required: ["Identification de l'insecte par un expert"],
      },
    ],
    traitement: {
      treatment_required: "to_confirm",
      treatment_type: "specialist_assessment",
      objective: "Confirmer la présence d'un organisme réglementé et suivre la procédure applicable.",
      recommended_actions: [
        "Programmer un contrôle rapproché",
        "Signaler le cas au service compétent (organisme réglementé)",
        "Gérer les rémanents selon la réglementation, sur avis d'un expert",
      ],
    },
    suivi: {
      next_inspection_days: 15,
      observations_to_collect: ["Photo rapprochée des rameaux", "Présence de miellat au sol"],
      warning_signs: ["Extension de la fumagine", "Rougissement de nouvelles pousses"],
    },
    sources: [
      { id: "PIN-01", name: "Cochenille tortue du pin (fiche OEPP)", source: "https://gd.eppo.int/taxon/TOUMPA" },
      {
        id: "PIN-01-REG",
        name: "Arrêté du 11 mars 2022 (organisme réglementé)",
        source: "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000045358762",
      },
    ],
    decision: {
      commentaire: "Organisme réglementé suspecté : signalement fait, contrôle prévu sous 15 jours.",
      actions: ["controle_15_jours", "signalement_reglementaire", "expertise"],
    },
  },
  {
    dossier: "platane",
    espece: "Platanus x hispanica",
    etatPrefere: "vert",
    nomCommun: "Platane",
    contexte: { arrosage: "oui", travaux: "non" },
    urgence: "green",
    couleur: "vert",
    resumeVision: "Houppier dense et vert, écorce qui se desquame en plaques (normal pour l'espèce), feuille saine.",
    qualite: [],
    questions: ["Des travaux de voirie ou de tranchée sont-ils prévus à proximité ?"],
    resume:
      "Houppier dense et vert, écorce desquamée en plaques comme il est normal chez le platane, pas de symptôme " +
      "préoccupant visible. Suivi normal à la prochaine tournée.",
    hypotheses: [
      {
        name: "Arbre en bonne santé apparente",
        category: "other",
        confidence: "high",
        severity: "low",
        description: "Aucun indice de maladie ou de ravageur sur les photos fournies.",
        supporting_evidence: ["Feuillage dense et vert (photos ensemble et feuilles)", "Écorce typique de l'espèce"],
        contradictory_evidence: [],
        confirmation_required: [],
      },
      {
        name: "Chancre coloré du platane (peu probable)",
        category: "fungal",
        confidence: "low",
        severity: "critical",
        description: "Maladie grave du platane, à toujours écarter en zone méditerranéenne.",
        supporting_evidence: [],
        contradictory_evidence: ["Pas de dessèchement de branches ni de nécrose bleu-noir sur l'écorce"],
        confirmation_required: ["Surveiller l'apparition de branches sèches dans le houppier"],
      },
      {
        name: "Contrainte culturale (sol, travaux)",
        category: "environmental",
        confidence: "low",
        severity: "low",
        description: "Le compactage du sol ou des travaux proches peuvent affaiblir l'arbre à terme.",
        supporting_evidence: [],
        contradictory_evidence: ["Aucun travaux signalé", "Feuillage vigoureux"],
        confirmation_required: ["État du sol au pied de l'arbre"],
      },
    ],
    traitement: {
      treatment_required: "no",
      treatment_type: "monitoring",
      objective: "Maintenir le suivi habituel.",
      recommended_actions: ["Surveillance à la prochaine tournée"],
    },
    suivi: {
      next_inspection_days: 180,
      observations_to_collect: ["Photo d'ensemble à la prochaine tournée"],
      warning_signs: ["Branches sèches", "Taches bleu-noir sur l'écorce"],
    },
    sources: [],
    decision: { commentaire: "RAS, suivi normal.", actions: ["surveillance_prochaine_tournee"] },
  },
];

async function appeler<T>(etape: string, chemin: string, init: RequestInit = {}, attendu = 200): Promise<T> {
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

/** --refaire : supprime les visites marquées « Démonstration » et leurs photos (accès direct à Supabase). */
async function supprimerVisitesDemo() {
  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) throw new Error("--refaire : lancer avec --env-file=.env.local (SUPABASE_URL et clé secrète).");
  const supabase = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data, error } = await supabase.from("visites").select("id, photos, analyse_ia");
  if (error) throw error;
  const demo = data.filter((v) =>
    ((v.analyse_ia as { warnings?: unknown } | null)?.warnings as unknown[] | undefined)?.some(
      (w) => typeof w === "string" && w.startsWith(MARQUE)
    )
  );
  if (demo.length === 0) return console.log("· Aucune visite de démonstration à supprimer.\n");

  const photos = demo.flatMap((v) => (v.photos as { chemin: string }[]).map((p) => p.chemin));
  if (photos.length > 0) {
    const { error: e1 } = await supabase.storage.from("photos").remove(photos);
    if (e1) throw e1;
  }
  const { error: e2 } = await supabase.from("visites").delete().in("id", demo.map((v) => v.id));
  if (e2) throw e2;
  console.log(`· ${demo.length} visite(s) de démonstration et ${photos.length} photo(s) supprimées.\n`);
}

async function creerVisiteDemo(cas: Cas, arbres: ArbreResume[]) {
  // Arbre de démo de la bonne espèce, de préférence dans l'état attendu, et sans visite.
  const candidats = arbres
    .filter((a) => a.espece === cas.espece)
    .sort((a, b) => Number(b.etat === cas.etatPrefere) - Number(a.etat === cas.etatPrefere));
  for (const arbre of candidats) {
    const carnet = await appeler<{ arbre: { fictif: boolean }; visites: unknown[] }>(
      `${cas.dossier} : lecture de ${arbre.code}`, `/api/arbres/${arbre.id}`
    );
    if (!carnet.arbre.fictif) continue;
    if (carnet.visites.length > 0) {
      console.log(`· ${cas.dossier} : ${arbre.code} a déjà une visite, rien à faire.`);
      return;
    }

    // 1. Visite : 4 photos d'illustration + contexte
    const form = new FormData();
    for (const organe of ORGANES) {
      const octets = new Uint8Array(await readFile(join(DOSSIER, cas.dossier, `${organe}.jpg`)));
      form.append(organe, new Blob([octets], { type: "image/jpeg" }), `${organe}.jpg`);
    }
    form.append("contexte", JSON.stringify(cas.contexte));
    const { visite } = await appeler<{ visite: { id: string } }>(
      `${cas.dossier} : envoi des photos`, `/api/arbres/${arbre.id}/visites`, { method: "POST", body: form }, 201
    );

    // 2. Analyse au format du backend Python (AnalysisResponse), marquée « Démonstration »
    const expert = cas.urgence !== "green";
    const analyse = {
      location: { latitude: arbre.lat, longitude: arbre.lng },
      vision: {
        identification: { common_name: cas.nomCommun, scientific_name: cas.espece, confidence: "high" },
        image_quality: { usable: true, images_analyzed: 4, issues: cas.qualite, missing_views: [] },
        summary: cas.resumeVision,
        additional_questions: cas.questions,
      },
      diagnosis: {
        species: cas.espece,
        hypotheses: cas.sources.map((s) => ({ id: s.id, name: s.name, source: s.source })),
        requires_expert_validation: expert,
      },
      decision: {
        urgency: cas.urgence,
        summary: cas.resume,
        hypotheses: cas.hypotheses,
        treatment: { ...cas.traitement, justification: cas.resume, professional_validation_required: expert },
        follow_up: cas.suivi,
        limitations: ["Diagnostic visuel à partir de 4 photos : l'intérieur du tronc ou du stipe n'est pas visible."],
        requires_expert_validation: expert,
      },
      warnings: [AVERTISSEMENT],
    };
    await appeler(`${cas.dossier} : analyse`, `/api/arbres/${arbre.id}/visites/${visite.id}`,
      { method: "PATCH", ...json({ analyse }) });

    // 3. Décision de l'agent
    await appeler(`${cas.dossier} : validation`, `/api/arbres/${arbre.id}/visites/${visite.id}/validation`, {
      method: "POST",
      ...json({
        par: "Agent Espaces verts (démo)",
        couleurRetenue: cas.couleur,
        actionsRetenues: cas.decision.actions,
        commentaire: cas.decision.commentaire,
      }),
    });
    console.log(`✓ ${cas.dossier} : ${arbre.code} · ${arbre.nom} → ${cas.couleur}  ${BASE_URL}/carnet/${arbre.id}`);
    return;
  }
  throw new Error(`${cas.dossier} : aucun arbre fictif « ${cas.espece} » dans la base. Lancer d'abord scripts/seed.ts.`);
}

async function main() {
  console.log(`Visites de démonstration sur ${BASE_URL}\n`);
  if (process.argv.includes("--refaire")) await supprimerVisitesDemo();
  const { arbres } = await appeler<{ arbres: ArbreResume[] }>("Lecture des arbres", "/api/arbres");
  for (const cas of CAS) await creerVisiteDemo(cas, arbres);
  console.log("\nCrédits des photos : public/samples/demo/CREDITS.md");
}

// tsx exécute ce fichier en CommonJS (pas de "type": "module") : await uniquement dans une fonction.
main().catch((e) => {
  console.error(`\n✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

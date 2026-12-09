// Affichage de l'analyse du Back IA dans le carnet de santé.
// L'analyse est stockée telle quelle par le Carnet : on la lit prudemment (tous les champs sont facultatifs),
// au format du backend Python. Tout ce qui est affiché ici est une PROPOSITION de l'IA.
import { RobotIcon, WarningIcon } from "@phosphor-icons/react/ssr";

import type { Etat } from "@/lib/carnet/depot";

// ---------------------------------------------------------------------------
// Lecture tolérante de l'analyse
// ---------------------------------------------------------------------------
type HypotheseIA = {
  nom: string;
  confiance: string | null;
  gravite: string | null;
  description: string | null;
  pour: string[];
  contre: string[];
  aConfirmer: string[];
};

export type AnalyseLue = {
  urgence: Etat | null;
  resume: string | null;
  hypotheses: HypotheseIA[];
  conseils: { objectif: string | null; actions: string[]; validationPro: boolean } | null;
  suivi: { jours: number | null; signes: string[]; aObserver: string[] } | null;
  questions: string[];
  qualite: { utilisable: boolean | null; problemes: string[]; vuesManquantes: string[] } | null;
  sources: { nom: string; source: string }[];
  prediction: string | null;
  expertRequis: boolean;
  avertissements: string[];
};

const texte = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const liste = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()) : []);
const objet = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);

const URGENCE: Record<string, Etat> = { green: "vert", orange: "orange", red: "rouge", vert: "vert", rouge: "rouge" };

export function lireAnalyse(analyse: unknown): AnalyseLue | null {
  const a = objet(analyse);
  if (!a) return null;
  const decision = objet(a.decision);
  const vision = objet(a.vision);
  const diagnostic = objet(a.diagnosis);
  const traitement = objet(decision?.treatment);
  const suivi = objet(decision?.follow_up);
  const qualite = objet(vision?.image_quality);

  const hypotheses = (Array.isArray(decision?.hypotheses) ? decision.hypotheses : [])
    .map(objet)
    .filter((h): h is Record<string, unknown> => !!h && !!texte(h.name))
    .slice(0, 3)
    .map((h) => ({
      nom: texte(h.name)!,
      confiance: texte(h.confidence),
      gravite: texte(h.severity),
      description: texte(h.description),
      pour: liste(h.supporting_evidence),
      contre: liste(h.contradictory_evidence),
      aConfirmer: liste(h.confirmation_required),
    }));

  // Fiches de connaissance consultées par le Back IA (diagnosis.hypotheses) : ce sont les « sources ».
  const sources = (Array.isArray(diagnostic?.hypotheses) ? diagnostic.hypotheses : [])
    .map(objet)
    .filter((h): h is Record<string, unknown> => !!h && !!texte(h.name) && !!texte(h.source))
    .map((h) => ({ nom: texte(h.name)!, source: texte(h.source)! }));

  const jours = typeof suivi?.next_inspection_days === "number" ? suivi.next_inspection_days : null;

  return {
    urgence: URGENCE[String(decision?.urgency ?? objet(a.resultat)?.couleur ?? "")] ?? null,
    resume: texte(decision?.summary) ?? texte(vision?.summary) ?? texte(a.explication),
    hypotheses,
    conseils: traitement
      ? {
          objectif: texte(traitement.objective),
          actions: liste(traitement.recommended_actions),
          validationPro: traitement.professional_validation_required === true,
        }
      : null,
    suivi: suivi ? { jours, signes: liste(suivi.warning_signs), aObserver: liste(suivi.observations_to_collect) } : null,
    questions: liste(vision?.additional_questions),
    qualite: qualite
      ? {
          utilisable: typeof qualite.usable === "boolean" ? qualite.usable : null,
          problemes: liste(qualite.issues),
          vuesManquantes: liste(qualite.missing_views),
        }
      : null,
    sources,
    prediction: texte(decision?.overall_prediction_explanation),
    expertRequis: decision?.requires_expert_validation === true || diagnostic?.requires_expert_validation === true,
    avertissements: liste(a.warnings),
  };
}

// ---------------------------------------------------------------------------
// Affichage
// ---------------------------------------------------------------------------
const CONFIANCE: Record<string, string> = { low: "faible", medium: "moyenne", high: "élevée" };
const GRAVITE: Record<string, string> = { low: "faible", moderate: "modérée", high: "élevée", critical: "critique" };
const LIBELLE_ETAT: Record<Etat, string> = { rouge: "Urgence", orange: "À programmer", inconnu: "Non évalué", vert: "Suivi normal" };
const PASTILLE: Record<Etat, string> = {
  rouge: "bg-urgence-rouge",
  orange: "bg-urgence-orange",
  vert: "bg-urgence-vert",
  inconnu: "bg-muted-foreground",
};

function Liste({ titre, items }: { titre: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{titre}</p>
      <ul className="list-disc pl-5">
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

function Repliable({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <details className="rounded-md border bg-background p-2">
      <summary className="cursor-pointer text-sm font-medium">{titre}</summary>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </details>
  );
}

export function BlocAnalyse({ analyse }: { analyse: AnalyseLue }) {
  const { conseils, suivi, qualite } = analyse;
  const aDesConseils = !!conseils?.objectif || (conseils?.actions.length ?? 0) > 0 || !!suivi || !!analyse.prediction;
  const aDuPourquoi =
    analyse.sources.length > 0 || analyse.questions.length > 0 ||
    (qualite && (qualite.utilisable === false || qualite.problemes.length > 0 || qualite.vuesManquantes.length > 0));

  return (
    <div className="flex flex-col gap-3 rounded-md bg-muted p-3 text-sm">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <RobotIcon className="size-4" />
        Proposé par l&apos;IA, à confirmer par l&apos;agent
      </p>

      {analyse.urgence && (
        <p className="flex items-center gap-1.5 font-medium">
          Urgence proposée :
          <span className={`size-2.5 rounded-full ${PASTILLE[analyse.urgence]}`} aria-hidden />
          {LIBELLE_ETAT[analyse.urgence]}
        </p>
      )}
      {analyse.resume && <p>{analyse.resume}</p>}

      {analyse.hypotheses.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">Hypothèses classées (de la plus à la moins probable)</p>
          <ol className="flex flex-col gap-2">
            {analyse.hypotheses.map((h, i) => (
              <li key={h.nom} className="rounded-md border bg-background p-2">
                <p className="font-medium">
                  {i + 1}. {h.nom}
                </p>
                <p className="text-xs text-muted-foreground">
                  {h.confiance && <>Confiance {CONFIANCE[h.confiance] ?? h.confiance}</>}
                  {h.confiance && h.gravite && " · "}
                  {h.gravite && <>Gravité {GRAVITE[h.gravite] ?? h.gravite}</>}
                </p>
                {h.description && <p className="mt-1">{h.description}</p>}
                <div className="mt-1 flex flex-col gap-1">
                  <Liste titre="Indices pour" items={h.pour} />
                  <Liste titre="Indices contre" items={h.contre} />
                  <Liste titre="À confirmer" items={h.aConfirmer} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {aDesConseils && (
        <Repliable titre="Conseils et suivi proposés">
          {conseils?.objectif && <p>{conseils.objectif}</p>}
          <Liste titre="Actions proposées" items={conseils?.actions ?? []} />
          {conseils?.validationPro && (
            <p className="text-xs font-medium">Validation par un professionnel requise avant toute intervention.</p>
          )}
          {suivi?.jours && <p>Prochain contrôle proposé : sous {suivi.jours} jours.</p>}
          <Liste titre="Signes d'aggravation à surveiller" items={suivi?.signes ?? []} />
          <Liste titre="Observations à recueillir" items={suivi?.aObserver ?? []} />
          {analyse.prediction && (
            <p>
              <span className="text-xs font-medium text-muted-foreground">
                Évolution (prédiction expérimentale, modèle entraîné sur des données synthétiques) :{" "}
              </span>
              {analyse.prediction}
            </p>
          )}
        </Repliable>
      )}

      {aDuPourquoi && (
        <Repliable titre="Pourquoi ? Sources, qualité des photos, questions">
          {analyse.sources.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Fiches de connaissance consultées</p>
              <ul className="list-disc pl-5">
                {analyse.sources.map((s) => (
                  <li key={s.nom}>
                    {s.nom} —{" "}
                    {s.source.startsWith("http") ? (
                      <a href={s.source} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                        source
                      </a>
                    ) : (
                      s.source
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {qualite?.utilisable === false && <p className="font-medium">Photos jugées inexploitables par l&apos;IA.</p>}
          <Liste titre="Qualité des photos" items={qualite?.problemes ?? []} />
          <Liste titre="Vues manquantes" items={qualite?.vuesManquantes ?? []} />
          <Liste titre="Questions complémentaires" items={analyse.questions} />
        </Repliable>
      )}

      {analyse.avertissements.length > 0 && (
        <ul className="flex flex-col gap-1 border-t pt-2 text-xs text-muted-foreground">
          {analyse.avertissements.map((w) => (
            <li key={w} className="flex gap-1.5">
              <WarningIcon className="mt-0.5 size-3.5 shrink-0" />
              {w}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

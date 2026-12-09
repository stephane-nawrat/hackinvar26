"use client";
// Carte Leaflet + OpenStreetMap. Chargée uniquement côté navigateur (voir CarteArbres.tsx).
import "leaflet/dist/leaflet.css";
import "./carte.css";

import type { CircleMarker as CercleLeaflet } from "leaflet";
import Link from "next/link";
import { useEffect, useRef, type RefObject } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";

import type { ArbreResume, Etat } from "@/lib/carnet/depot";

const SAINTE_MAXIME: [number, number] = [43.311, 6.635];

const LIBELLE_ETAT: Record<Etat, string> = {
  rouge: "Urgence",
  orange: "À programmer",
  inconnu: "Non évalué",
  vert: "Suivi normal",
};

type Props = {
  arbres: ArbreResume[];
  selection: string | null;
  onSelection: (id: string) => void;
  hauteur?: string; // classe Tailwind, ex. "h-56" pour la mini-carte de la fiche
  lienFiche?: boolean; // affiche « Voir la fiche » dans la bulle
};

export default function CarteLeaflet({ arbres, selection, onSelection, hauteur = "h-[55vh]", lienFiche = true }: Props) {
  // Un repère Leaflet par arbre, pour pouvoir ouvrir sa bulle depuis la liste.
  const reperes = useRef(new Map<string, CercleLeaflet>());

  return (
    <MapContainer center={SAINTE_MAXIME} zoom={15} scrollWheelZoom className={`${hauteur} z-0 w-full rounded-lg`}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CadrageAuto arbres={arbres} />
      <SuiviSelection selection={selection} arbres={arbres} reperes={reperes} />
      {arbres.map((a) => (
        // Des cercles plutôt que des icônes : évite le bug classique des icônes Leaflet sous Next.js.
        // La couleur vient de la classe CSS (variables --urgence-*), voir carte.css.
        <CircleMarker
          key={a.id}
          ref={(r) => {
            if (r) reperes.current.set(a.id, r);
            else reperes.current.delete(a.id);
          }}
          center={[a.lat, a.lng]}
          radius={a.id === selection ? 11 : a.etat === "rouge" ? 9 : 7}
          pathOptions={{ className: `arbre arbre-${a.etat}${a.id === selection ? " arbre-selection" : ""}` }}
          eventHandlers={{ click: () => onSelection(a.id) }}
        >
          <Popup>
            <strong>{a.nom}</strong>
            <br />
            {a.code} · <em>{a.espece ?? "espèce à confirmer"}</em>
            <br />
            État : {LIBELLE_ETAT[a.etat]}
            {lienFiche && (
              <>
                <br />
                <Link href={`/carnet/${a.id}`}>Voir la fiche →</Link>
              </>
            )}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

/** Recadre la carte sur les arbres affichés à chaque changement de filtre. */
function CadrageAuto({ arbres }: { arbres: ArbreResume[] }) {
  const carte = useMap();
  // Clé = liste des ids : le cadrage ne se refait que si les arbres affichés changent.
  const cle = arbres.map((a) => a.id).join(",");
  useEffect(() => {
    if (arbres.length === 0) return;
    if (arbres.length === 1) {
      carte.setView([arbres[0].lat, arbres[0].lng], 17);
      return;
    }
    carte.fitBounds(
      arbres.map((a) => [a.lat, a.lng] as [number, number]),
      { padding: [40, 40], maxZoom: 17 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- volontaire : on recadre seulement quand la liste change
  }, [cle, carte]);
  return null;
}

/** Quand un arbre est choisi dans la liste : la carte s'y rend et ouvre sa bulle. */
function SuiviSelection(props: {
  selection: string | null;
  arbres: ArbreResume[];
  reperes: RefObject<Map<string, CercleLeaflet>>; // lu dans l'effet, jamais pendant l'affichage
}) {
  const carte = useMap();
  const { selection, arbres, reperes } = props;
  useEffect(() => {
    if (!selection) return;
    const arbre = arbres.find((a) => a.id === selection);
    if (!arbre) return;
    carte.flyTo([arbre.lat, arbre.lng], Math.max(carte.getZoom(), 17), { duration: 0.6 });
    reperes.current.get(selection)?.openPopup();
  }, [selection, arbres, reperes, carte]);
  return null;
}

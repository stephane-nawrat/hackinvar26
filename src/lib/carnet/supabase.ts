// Client Supabase du Back Carnet — SERVEUR UNIQUEMENT.
//
// Il utilise la clé secrète (service_role / sb_secret_…) qui a tous les droits sur la base
// et sur le bucket « photos ». Il ne doit jamais être importé dans un fichier "use client" :
// la ligne ci-dessous fait échouer la compilation si cela arrive.
import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Renvoie le client Supabase serveur, créé une seule fois.
 *
 * Création « à la demande » (et non au chargement du fichier) : si une variable manque,
 * seule la route qui en a besoin échoue, avec un message clair, au lieu de casser le build.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) {
    throw new Error(
      "Configuration Supabase manquante : renseigner SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local"
    );
  }

  client = createClient(url, cle, {
    // Pas de session utilisateur : c'est le serveur qui parle à la base, pas un agent connecté.
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

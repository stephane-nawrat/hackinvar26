import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// next/font télécharge la police au build et l'expose dans une variable CSS.
// Le nom de la variable doit être celui que lit Tailwind (voir @theme dans globals.css) :
// --font-sans pour le texte, --font-geist-mono pour le code.
const fontSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Arbor'IA Sainte-Maxime",
  description:
    "Pré-diagnostic des arbres sur le terrain pour le service Espaces verts de Sainte-Maxime.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning : certaines extensions (Dark Reader, ColorZilla…) ajoutent des attributs à <html> et
    // <body> avant React. On ignore ces différences d'ATTRIBUTS sur ces deux balises uniquement ; le contenu de la
    // page reste vérifié normalement.
    <html
      lang="fr"
      className={`${fontSans.variable} ${fontMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Archivo, Source_Sans_3 } from "next/font/google";
import "./globals.css";

const titulo = Archivo({ variable: "--fonte-titulo", subsets: ["latin"] });
const texto = Source_Sans_3({ variable: "--fonte-texto", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Atalaia Proteção Veicular", template: "%s | Atalaia" },
  description: "Cotações e propostas de proteção veicular.",
};

export const viewport: Viewport = { themeColor: "#14284b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${texto.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}

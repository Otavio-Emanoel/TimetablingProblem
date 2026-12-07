import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";

const bodyFont = Space_Grotesk({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EtecFlow — Gestão & Otimização de Grade Horária",
  description:
    "Sistema de alocação e otimização de horários escolares da ETEC com co-teaching, turnos sobrepostos, auditoria e exportação PDF/CSV.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className={`${bodyFont.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}

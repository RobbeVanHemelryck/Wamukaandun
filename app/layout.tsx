import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers(); const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"; const protocol = h.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  return { metadataBase: new URL(`${protocol}://${host}`), title: "wamoekaandoen — je digitale garderobe", description: "Bewaar je kleding, stel outfits samen en vind sneller wat je aandoet.", openGraph: { title: "wamoekaandoen", description: "Je kleding. Je looks. Alles op één plek.", type: "website", images: [{ url: "/og.png", width: 1732, height: 910, alt: "wamoekaandoen — je digitale garderobe" }] }, twitter: { card: "summary_large_image", title: "wamoekaandoen", description: "Je kleding. Je looks. Alles op één plek.", images: ["/og.png"] } };
}
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="nl"><body>{children}</body></html>; }



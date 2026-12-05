import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPortfolio } from "@/prototypes/redesign/load";
import { VARIANTS } from "@/prototypes/redesign/variants";
import "@/prototypes/redesign/proto.css";

export const dynamicParams = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  return VARIANTS.map((variant) => ({ variant: variant.slug }));
}

/** One direction on its own, server-rendered, without the picker. */
export default async function StandaloneDirection({ params }: { params: Promise<{ variant: string }> }) {
  const { variant: slug } = await params;
  const variant = VARIANTS.find((v) => v.slug === slug);
  if (!variant) notFound();
  return (
    <div data-proto="">
      <variant.Component data={loadPortfolio()} />
    </div>
  );
}

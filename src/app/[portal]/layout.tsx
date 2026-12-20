import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { timingSafeEqualStr } from "@/lib/crypto";
import { getAdminPortalSlug } from "@/lib/env";

export const metadata: Metadata = {
  title: "系統管理中心",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function PortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ portal: string }>;
}) {
  const { portal } = await params;
  const expectedSlug = getAdminPortalSlug();

  if (!timingSafeEqualStr(portal, expectedSlug)) {
    notFound();
  }

  return <>{children}</>;
}

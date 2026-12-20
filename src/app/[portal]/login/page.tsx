import { redirect } from "next/navigation";
import AdminLoginClient from "@/components/admin/AdminLoginClient";
import { getAuthenticatedAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  params,
}: {
  params: Promise<{ portal: string }>;
}) {
  const { portal } = await params;
  const session = await getAuthenticatedAdmin();
  if (session) {
    redirect(`/${portal}`);
  }

  return <AdminLoginClient portalSlug={portal} />;
}

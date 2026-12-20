import { redirect } from "next/navigation";
import AdminConsoleClient from "@/components/admin/AdminConsoleClient";
import { getAuthenticatedAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminConsolePage({
  params,
}: {
  params: Promise<{ portal: string }>;
}) {
  const { portal } = await params;
  const context = await getAuthenticatedAdmin();

  if (!context) {
    redirect(`/${portal}/login`);
  }

  return (
    <AdminConsoleClient
      portalSlug={portal}
      initialAdmin={context.admin}
      initialCsrfToken={context.session.csrfToken}
    />
  );
}

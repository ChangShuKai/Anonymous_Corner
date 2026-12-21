import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminConsoleClient from "@/components/admin/AdminConsoleClient";
import { getAuthenticatedAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "系統管理中心",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function AdminPage() {
  const context = await getAuthenticatedAdmin();

  if (!context) {
    redirect("/adminlogin");
  }

  return (
    <AdminConsoleClient
      initialAdmin={context.admin}
      initialCsrfToken={context.session.csrfToken}
    />
  );
}

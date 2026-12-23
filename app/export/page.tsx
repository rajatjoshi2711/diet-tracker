import { redirect } from "next/navigation";
import { ExportForm } from "@/app/export/export-form";
import { Header } from "@/app/header";
import { familySince } from "@/lib/db";
import { istNow } from "@/lib/meals";
import { currentUser } from "@/lib/session";

export default async function ExportPage() {
  const user = await currentUser();
  if (!user) redirect("/");
  return (
    <>
      <Header userName={user.name} page="export" />
      <main className="page narrow">
        <ExportForm joinedOn={user.joinedOn} familySince={(await familySince()) ?? user.joinedOn} today={istNow().date} />
      </main>
    </>
  );
}

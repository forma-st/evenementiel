import { db } from "@/lib/db";
import { DossierForm } from "@/components/DossierForm";
import { allEntities, canSeeFinance, myEntityIds } from "@/lib/entities";
import { Back, PageHeader } from "@/components/ui";
import { createDossier } from "../../actions";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Nouvelle prestation" };

async function entityOptions(userId: string) {
  const [all, mine] = await Promise.all([allEntities(), myEntityIds(userId)]);
  return all.map((e) => ({ id: e.id, name: e.name, owner: e.owner, mine: mine.includes(e.id) }));
}

export default async function NewDossier({ searchParams }: { searchParams: Promise<{ clientId?: string; type?: string }> }) {
  const me = await requireStaff();
  const ents = await entityOptions(me.id);
  const { clientId, type } = await searchParams;
  const [clients, users] = await Promise.all([
    db.client.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.user.findMany({ where: { role: { not: "CLIENT" }, active: true }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="max-w-3xl">
      <Back href="/prestations">Prestations</Back>
      <PageHeader title="Nouvelle prestation" subtitle={<>Le client n&apos;existe pas encore ? <a href="/clients/nouveau" className="text-link-600 hover:underline">Créez-le d&apos;abord</a>.</>} />
      <DossierForm action={createDossier} clients={clients} users={users} defaultClientId={clientId} defaultType={type === "LOCATION" || type === "PRET" ? type : undefined} submit="Créer la prestation" entities={ents} />
    </div>
  );
}

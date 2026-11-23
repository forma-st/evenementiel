import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { DossierForm } from "@/components/DossierForm";
import { allEntities, canSeeFinance, myEntityIds } from "@/lib/entities";
import { Back, PageHeader } from "@/components/ui";
import { updateDossier } from "../../../actions";
import { requireStaff } from "@/lib/auth";
import { assertDossierVisible } from "@/lib/permissions";

async function entityOptions(userId: string) {
  const [all, mine] = await Promise.all([allEntities(), myEntityIds(userId)]);
  return all.map((e) => ({ id: e.id, name: e.name, owner: e.owner, mine: mine.includes(e.id) }));
}

export default async function EditDossier({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireStaff();
  await assertDossierVisible(me, id);
  const ents = await entityOptions(me.id);
  const [dossier, clients, users] = await Promise.all([
    db.dossier.findUnique({ where: { id } }),
    db.client.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.user.findMany({ where: { role: { not: "CLIENT" }, active: true }, select: { id: true, name: true } }),
  ]);
  if (!dossier) notFound();
  return (
    <div className="max-w-3xl">
      <Back href={`/prestations/${id}`}>{dossier.reference}</Back>
      <PageHeader title="Modifier la prestation" />
      <DossierForm action={updateDossier.bind(null, id)} dossier={dossier} clients={clients} users={users} submit="Enregistrer" entities={ents} finance={await canSeeFinance(me, dossier)} />
    </div>
  );
}

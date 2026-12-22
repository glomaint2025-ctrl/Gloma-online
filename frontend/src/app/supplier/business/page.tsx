import { supplierContext } from "@/server/auth/current";
import { PageHead, Status } from "@/components/admin/ui";
import { SupplierDetailsForm } from "@/components/account/DetailsForms";

export const metadata = { title: "Business details" };

export default async function SupplierBusinessPage() {
  const { org, actor } = await supplierContext();
  const owner = actor.grants.some((g) => g.organizationId === org.id && g.role === "supplier_owner");
  return (
    <>
      <PageHead kicker="Supplier" title="Business details" lead={<>Your business, warehouse and how orders are delivered. Status: <Status value={org.status} /></>} />
      {owner ? (
        <SupplierDetailsForm orgId={org.id} locked={org.status === "under_review"} initial={{
          businessName: org.name, legalName: org.legalName, registrationNo: org.registrationNo, district: org.district, address: org.address,
          fulfilment: org.fulfilment, warehouseAddress: org.warehouseAddress, warehouseDistrict: org.warehouseDistrict,
        }} />
      ) : <p>Only the business owner can change these details.</p>}
    </>
  );
}

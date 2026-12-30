import db from "@/lib/db";
import { InvoiceView } from "@/components/finance/invoice-view";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const invoice = await db("invoices").where("id", id).first();
  if (!invoice) {
    notFound();
  }

  const items = await db("invoice_items").where("invoice_id", id);
  const fullInvoice = { ...invoice, items };

  return (
    <div className="pb-8 print:pb-0">
      <InvoiceView invoice={fullInvoice} />
    </div>
  );
}

import { redirect } from "next/navigation";

export default function CheckPlnRedirectPage() {
  redirect("/assets?tambah=1");
}

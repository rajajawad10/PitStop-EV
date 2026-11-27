import { redirect } from "next/navigation";
import { CheckInForm } from "@/components/CheckInForm";

export default function CheckInPage({
  searchParams,
}: {
  searchParams: { c?: string };
}) {
  const raw = searchParams.c?.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  // Prefer smart scan route when a charger code is provided
  if (raw) {
    redirect(`/c/${encodeURIComponent(raw)}`);
  }
  return <CheckInForm chargerCode="PS01-C1" allowPicker />;
}

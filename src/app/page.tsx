import { redirect } from "next/navigation";

export default function Home({
  searchParams,
}: {
  searchParams: { c?: string };
}) {
  const code = searchParams.c?.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (code) {
    redirect(`/c/${encodeURIComponent(code)}`);
  }
  redirect("/check-in");
}

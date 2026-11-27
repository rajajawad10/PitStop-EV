import { ScanRouter } from "@/components/ScanRouter";

export default function ChargerQRPage({
  params,
}: {
  params: { code: string };
}) {
  const code = decodeURIComponent(params.code);
  return <ScanRouter rawCode={code} />;
}

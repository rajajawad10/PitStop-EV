import { SessionLive } from "@/components/SessionLive";

export default function SessionPage({ params }: { params: { id: string } }) {
  return <SessionLive sessionId={params.id} />;
}

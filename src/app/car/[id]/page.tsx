import { CarOwnerPortal } from "@/components/CarOwnerPortal";

export default function CarOwnerPage({ params }: { params: { id: string } }) {
  return <CarOwnerPortal sessionId={params.id} />;
}

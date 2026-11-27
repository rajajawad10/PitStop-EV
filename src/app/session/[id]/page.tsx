import { redirect } from "next/navigation";

/** Legacy route — car owners now use /car/[id]. */
export default function SessionPage({ params }: { params: { id: string } }) {
  redirect(`/car/${params.id}`);
}

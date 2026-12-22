import { Suspense } from "react";
import { ProjectApp } from "@/components/ProjectApp";

async function ProjectRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectApp projectId={id} view="protokoll" />;
}

export default function ProtokollPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="wrap"><p>Laddar projekt…</p></main>}>
      <ProjectRoute params={params} />
    </Suspense>
  );
}

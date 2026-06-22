import { MinerDetail } from "@/components/MinerDetail";

export default async function MinerPage({
  params,
}: {
  params: Promise<{ miner_uid: string }>;
}) {
  const { miner_uid } = await params;
  const minerUid = parseInt(miner_uid, 10);

  if (Number.isNaN(minerUid)) {
    return (
      <main className="mx-auto max-w-7xl p-6">
        <p className="text-red-600">Invalid miner UID.</p>
      </main>
    );
  }

  return <MinerDetail minerUid={minerUid} />;
}

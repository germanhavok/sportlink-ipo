import { notFound } from 'next/navigation';
import PublicPersonPage from './_content';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) notFound();
  return <PublicPersonPage authorId={Number(id)} />;
}

import { SinglePost } from '@/widgets/social-feed';

export default function PostContent({ id }: { id: number }) {
  return (
    <main className="sl-page sl-page--narrow">
      <SinglePost id={id} />
    </main>
  );
}

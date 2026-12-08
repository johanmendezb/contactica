import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';
import { env } from '@/lib/env';
import { safeEqual } from '@/lib/secret';

export const dynamic = 'force-dynamic';

/** GET /api/draft?secret=...&slug=/productos/seguro-auto enables draft mode; ?disable=1 turns it off. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const draft = await draftMode();
  if (url.searchParams.get('disable') === '1') {
    draft.disable();
    redirect('/');
  }
  if (!safeEqual(url.searchParams.get('secret') ?? '', env.previewSecret())) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  const slug = url.searchParams.get('slug') ?? '/';
  // Only same-site relative paths: never an open redirect.
  if (!slug.startsWith('/') || slug.startsWith('//') || slug.includes('\\')) {
    return Response.json({ error: 'invalid_slug' }, { status: 400 });
  }
  draft.enable();
  redirect(slug);
}

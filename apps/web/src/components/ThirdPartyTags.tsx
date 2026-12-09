import { ConsentAndTags } from '@/components/ConsentAndTags';
import { flagEnabled } from '@/lib/flags';

/** Kill switch `third-party-tags`: OFF means GTM is never loaded, even after consent (the banner still works). */
export async function ThirdPartyTags({ gtmId }: { gtmId: string }) {
  const on = await flagEnabled('third-party-tags');
  return <ConsentAndTags gtmId={on ? gtmId : ''} />;
}

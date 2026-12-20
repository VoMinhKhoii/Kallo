import { DownloadActions } from './download-actions';
import { WaitlistPill } from './waitlist-pill';

export function HeroActions() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <DownloadActions placement="hero" />
      <WaitlistPill source="hero" />
    </div>
  );
}

import Link from '@/components/common/NavLink';

const POLICIES = [
  ['/legal/shipping-policy', 'Shipping'],
  ['/legal/returns-and-refunds-policy', 'Returns and refunds'],
  ['/legal/privacy-and-policy', 'Privacy'],
  ['/legal/terms-and-conditions', 'Terms'],
  ['/contact', 'Contact us'],
];

/**
 * The bottle page's own footer: policies, contact details and copyright. The
 * space at the bottom on smaller screens keeps it clear of the buy bar.
 */
export default function BottleFooter({ brand }) {
  const link = 'transition-colors hover:text-white';

  return (
    <footer className="bg-[#071a3d] pb-24 pt-6 text-[14px] text-white/75 lg:pb-6">
      <div className="df-container flex flex-col items-center gap-4 text-center lg:flex-row lg:justify-between lg:pr-28 lg:text-left">
        <div>
          <p>© {new Date().getFullYear()} Doctor Fresh. All rights reserved.</p>
          <p className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 lg:justify-start">
            {brand?.phone ? <a href={`tel:${brand.phoneRaw || brand.phone}`} className={link}>{brand.phone}</a> : null}
            {brand?.email ? <a href={`mailto:${brand.email}`} className={link}>{brand.email}</a> : null}
          </p>
        </div>
        <nav aria-label="Policies and contact" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          {POLICIES.map(([href, label]) => <Link key={href} href={href} className={link}>{label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}

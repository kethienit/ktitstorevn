import { SITE_CONFIG } from '../../data/siteConfig';

export function ZaloIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.03 2 11c0 2.75 1.38 5.21 3.55 6.86-.14 1.18-.65 2.4-1.31 3.24-.17.22-.01.55.27.51 1.67-.22 3.4-.86 4.62-1.57.9.24 1.87.37 2.87.37 5.52 0 10-4.03 10-9.41S17.52 2 12 2zm-4.95 7.45h3.55c.46 0 .74.5.49.89l-2.32 3.55h2.34a.55.55 0 0 1 0 1.1H7.18c-.46 0-.74-.5-.49-.89l2.33-3.55H7.05a.55.55 0 0 1 0-1.1zm5.77 1.38c1.14 0 2.02.9 2.02 2.08s-.88 2.08-2.02 2.08-2.02-.9-2.02-2.08.88-2.08 2.02-2.08zm0 1.05c-.55 0-.96.45-.96 1.03s.41 1.03.96 1.03.96-.45.96-1.03-.41-1.03-.96-1.03zm3.26-2.8a.55.55 0 0 1 .55.55v4.77a.55.55 0 0 1-1.1 0V9.63a.55.55 0 0 1 .55-.55z" />
    </svg>
  );
}

export function FacebookIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M13.5 21.95V13.8h2.74l.41-3.18H13.5V8.59c0-.92.26-1.55 1.58-1.55h1.69V4.2c-.29-.04-1.3-.13-2.47-.13-2.44 0-4.11 1.49-4.11 4.22v2.33H7.43v3.18h2.76v8.15a10.04 10.04 0 0 0 3.31 0z" />
    </svg>
  );
}

export function MessengerIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78c.02.57.61.94 1.13.71l1.98-.87c.17-.08.36-.09.54-.04.9.25 1.87.38 2.89.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm5.95 7.46-2.94 4.66a1.5 1.5 0 0 1-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.94-4.66a1.5 1.5 0 0 1 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.18.69.63z" />
    </svg>
  );
}

export function TelegramIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M21.2 4.63c.26-.88-.52-1.67-1.36-1.33L3.1 10.02c-.9.36-.85 1.65.07 1.94l4.18 1.31 1.62 5.05c.24.75 1.18.96 1.72.39l2.3-2.41 4.46 3.29c.69.51 1.68.13 1.85-.71l1.9-14.25zm-4.13 3.45-6.77 6.08a.5.5 0 0 0-.16.31l-.27 2.41-.89-2.83 8.09-5.97z" />
    </svg>
  );
}

const CONTACT_ITEMS = [
  {
    key: 'facebook',
    label: 'Facebook',
    href: SITE_CONFIG.contacts.facebookUrl,
    icon: FacebookIcon,
    style:
      'bg-[#1877F2]/10 text-[#1877F2] hover:bg-[#1877F2] hover:text-white dark:bg-[#1877F2]/20 dark:text-[#60A5FA] dark:hover:bg-[#1877F2] dark:hover:text-white',
  },
  {
    key: 'messenger',
    label: 'Messenger',
    href: SITE_CONFIG.contacts.messengerUrl,
    icon: MessengerIcon,
    style:
      'bg-[#A855F7]/10 text-[#9333EA] hover:bg-[#9333EA] hover:text-white dark:bg-[#A855F7]/20 dark:text-[#C084FC] dark:hover:bg-[#9333EA] dark:hover:text-white',
  },
  {
    key: 'zalo',
    label: `Zalo (${SITE_CONFIG.contacts.zaloPhone})`,
    href: SITE_CONFIG.contacts.zaloUrl,
    icon: ZaloIcon,
    style:
      'bg-[#0068FF]/10 text-[#0068FF] hover:bg-[#0068FF] hover:text-white dark:bg-[#0068FF]/20 dark:text-[#4DA3FF] dark:hover:bg-[#0068FF] dark:hover:text-white',
  },
  {
    key: 'telegram',
    label: `Telegram (@${SITE_CONFIG.contacts.telegramHandle})`,
    href: SITE_CONFIG.contacts.telegramUrl,
    icon: TelegramIcon,
    style:
      'bg-[#229ED9]/10 text-[#229ED9] hover:bg-[#229ED9] hover:text-white dark:bg-[#229ED9]/20 dark:text-[#38BDF8] dark:hover:bg-[#229ED9] dark:hover:text-white',
  },
] as const;

export function ContactIconGroup({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-10 w-10 rounded-xl';
  const ic = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <div className="flex flex-wrap items-center gap-2">
      {CONTACT_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            aria-label={item.label}
            title={item.label}
            className={`grid place-items-center transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${box} ${item.style}`}
          >
            <Icon className={ic} />
          </a>
        );
      })}
    </div>
  );
}

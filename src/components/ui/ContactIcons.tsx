import { SITE_CONFIG } from '../../data/siteConfig';

export function ZaloIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 1.8C18.7 1.8 23.4 5.7 23.4 10.8C23.4 15.9 18.7 19.8 12 19.8C10.5 19.8 9.05 19.6 7.75 19.25C5.9 20.4 3.9 21.25 2.35 21.5C1.75 21.6 1.35 21.05 1.75 20.55C2.65 19.45 3.3 18.35 3.55 17.25C1.65 15.55 0.6 13.35 0.6 10.8C0.6 5.7 5.3 1.8 12 1.8ZM12.38 9.47v-0.35h1.04v4.87h-0.59a0.44 0.44 0 0 1-0.44-0.44a2.52 2.52 0 0 1-1.49 0.49c-1.4 0-2.53-1.13-2.53-2.53c0-1.4 1.13-2.53 2.53-2.53a2.52 2.52 0 0 1 1.49 0.49ZM8.09 7.56v0.16c0 0.29-0.04 0.53-0.23 0.82l-0.02 0.03c-0.04 0.05-0.14 0.16-0.19 0.22L4.32 12.96h3.77v0.59a0.44 0.44 0 0 1-0.44 0.44H2.76v-0.28c0-0.34 0.08-0.49 0.19-0.65L6.5 8.67H2.91V7.56h5.18Zm6.58 6.43a0.37 0.37 0 0 1-0.37-0.37v-6.06h1.11v6.43H14.67ZM18.69 8.95C20.1 8.95 21.24 10.09 21.24 11.5c0 1.41-1.14 2.55-2.55 2.55c-1.41 0-2.55-1.14-2.55-2.55c0-1.4 1.14-2.54 2.55-2.54Zm-7.81 4.04c0.82 0 1.49-0.67 1.49-1.49c0-0.82-0.67-1.49-1.49-1.49s-1.49 0.67-1.49 1.49c0 0.82 0.67 1.49 1.49 1.49Zm7.81 0c0.83 0 1.5-0.67 1.5-1.5c0-0.83-0.67-1.5-1.5-1.5c-0.83 0-1.5 0.67-1.5 1.5c0 0.83 0.67 1.5 1.5 1.5Z"
      />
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

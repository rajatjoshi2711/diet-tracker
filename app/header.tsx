import Link from "next/link";
import { logOutUser } from "@/app/actions";
import { familyLabel } from "@/data/family";

const PAGES = [
  // Plate, list and download icons
  { id: "home", href: "/", label: "जेवण", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" },
  { id: "history", href: "/history", label: "नोंदी", icon: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" },
  { id: "export", href: "/export", label: "यादी डाउनलोड", icon: "M12 4v11M7 10.5l5 5 5-5M5 20h14" },
] as const;

export function Header({ userName, page }: { userName: string; page: (typeof PAGES)[number]["id"] }) {
  return (
    <header className="header">
      <div className="header-inner">
        <Link href="/" className="brand">Diet Tracker</Link>
        {/* Sits in the header on wide screens and along the bottom edge on phones. */}
        <nav aria-label="मुख्य">
          {PAGES.map(({ id, href, label, icon }) => (
            <Link key={id} href={href} aria-current={page === id ? "page" : undefined}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={icon} />
              </svg>
              {label}
            </Link>
          ))}
        </nav>
        <form action={logOutUser} className="who">
          <span className="who-name">{familyLabel(userName)}</span>
          <button type="submit">लॉग आउट</button>
        </form>
      </div>
    </header>
  );
}

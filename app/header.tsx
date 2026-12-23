import Link from "next/link";
import { switchUser } from "@/app/actions";

export function Header({ userName, page }: { userName: string; page: "home" | "export" }) {
  return (
    <header className="header">
      <div className="header-inner">
        <Link href="/" className="brand">Diet Tracker</Link>
        <nav aria-label="मुख्य">
          <Link href="/" aria-current={page === "home" ? "page" : undefined}>जेवण</Link>
          <Link href="/export" aria-current={page === "export" ? "page" : undefined}>यादी डाउनलोड</Link>
        </nav>
        <form action={switchUser} className="who">
          <span className="who-name">{userName}</span>
          <button type="submit" aria-label="दुसरी व्यक्ती निवडा">बदला</button>
        </form>
      </div>
    </header>
  );
}

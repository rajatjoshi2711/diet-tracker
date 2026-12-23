import Link from "next/link";
import { logOutUser } from "@/app/actions";
import { familyLabel } from "@/data/family";

export function Header({ userName, page }: { userName: string; page: "home" | "history" | "export" }) {
  return (
    <header className="header">
      <div className="header-inner">
        <Link href="/" className="brand">Diet Tracker</Link>
        <nav aria-label="मुख्य">
          <Link href="/" aria-current={page === "home" ? "page" : undefined}>जेवण</Link>
          <Link href="/history" aria-current={page === "history" ? "page" : undefined}>नोंदी</Link>
          <Link href="/export" aria-current={page === "export" ? "page" : undefined}>यादी डाउनलोड</Link>
        </nav>
        <form action={logOutUser} className="who">
          <span className="who-name">{familyLabel(userName)}</span>
          <button type="submit">लॉग आउट</button>
        </form>
      </div>
    </header>
  );
}

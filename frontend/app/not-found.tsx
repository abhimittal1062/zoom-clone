import { AlertTriangle } from "lucide-react";
import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="error-page">
      <section className="error-card">
        <span className="error-card__icon">
          <AlertTriangle size={28} />
        </span>
        <h1>Page not found</h1>
        <p>The page or meeting route you requested does not exist.</p>
        <Link className="button button--primary" href="/">
          Return to dashboard
        </Link>
      </section>
    </main>
  );
}

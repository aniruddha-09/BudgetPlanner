import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-8">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link className="text-sm font-medium text-primary" href="/dashboard">
        Back to dashboard
      </Link>
    </main>
  );
}

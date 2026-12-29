
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { LogoutButton } from "@/components/logout-button";

const groups = [
  {
    title: "Tracking",
    items: [
      { name: "Today", href: "/protected" },
      { name: "Log food", href: "/protected/log" },
      { name: "Paste to Log", href: "/protected/import" },
      { name: "AI Assistant", href: "/protected/assistant" },
      { name: "History", href: "/protected/history" },
    ],
  },
  {
    title: "Food library",
    items: [
      { name: "Foods", href: "/protected/foods" },
      { name: "Meals", href: "/protected/meals" },
    ],
  },
  {
    title: "Progress",
    items: [
      { name: "Weekly", href: "/protected/weekly" },
      { name: "Weight", href: "/protected/weight" },
      { name: "Analytics", href: "/protected/analytics" },
      { name: "Calculator", href: "/calculator" },
    ],
  },
];

const navigation = groups.flatMap((group) => group.items);

const mobileNavigation = [
  { name: "Today", href: "/protected" },
  { name: "Log food", href: "/protected/log" },
  { name: "Foods", href: "/protected/foods" },
];

const moreNavigation = navigation.filter(
  (item) =>
    !mobileNavigation.some((link) => link.href === item.href)
);

function Brand() {
  return (
    <Link
      href="/protected"
      className="flex items-center gap-3"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0d604a] text-xl font-bold text-white">
        D
      </span>

      <span className="text-xl font-bold tracking-tight text-[#0d604a]">
        DailyFuel
      </span>
    </Link>
  );
}

function DesktopNavigation() {
  const pathname = usePathname();

  return (
    <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto py-6 [scrollbar-width:thin]">

      {groups.map((group) => (
        <div key={group.title}>

          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {group.title}
          </p>

          <div className="space-y-1">

            {group.items.map((item) => {
              const active = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-emerald-50 font-semibold text-emerald-800"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}

          </div>
        </div>
      ))}

    </nav>
  );
}

function MobileNavigation() {
  const pathname = usePathname();

  return (
    <MobileMenu key={pathname} pathname={pathname} />
  );
}

function MobileMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>

      {open && (
        <button
          aria-label="Close navigation menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-black/20 md:hidden"
        />
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">

        <div className="grid grid-cols-4 gap-1">

          {mobileNavigation.map((item) => {
            const active = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`rounded-xl px-1 py-3 text-center text-xs font-semibold ${
                  active
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {item.name}
              </Link>
            );
          })}

          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-more-menu"
            onClick={() => setOpen(!open)}
            className={`rounded-xl py-3 text-xs font-semibold ${
              moreNavigation.some((item) => item.href === pathname)
                ? "bg-emerald-50 text-emerald-800"
                : "text-slate-600"
            }`}
          >
            {open ? "Close" : "More"}
          </button>

        </div>

        {open && (
          <div
            id="mobile-more-menu"
            className="absolute bottom-full left-3 right-3 mb-3 max-h-[60dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
          >

            <div className="grid grid-cols-2 gap-2">

              {moreNavigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={
                    pathname === item.href ? "page" : undefined
                  }
                  className={`rounded-xl px-3 py-4 text-sm font-medium ${
                    pathname === item.href
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-slate-50 text-slate-700"
                  }`}
                >
                  {item.name}
                </Link>
              ))}

            </div>
          </div>
        )}

      </nav>

    </>
  );
}

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f4f6f1] text-slate-900">

      <div className="flex min-h-screen">

        {/* Desktop sidebar */}

        <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-5 md:flex">

          <Brand />

          <Suspense fallback={<div className="flex-1" />}>
            <DesktopNavigation />
          </Suspense>

          <div className="shrink-0 border-t border-slate-200 pt-4">
            <LogoutButton />
          </div>

        </aside>

        {/* Content */}

        <div className="min-w-0 flex-1">

          <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 md:hidden">

            <Brand />

            <LogoutButton />

          </header>

          <div className="min-w-0 pb-[calc(6rem_+_env(safe-area-inset-bottom))] md:pb-0">
            {children}
          </div>

        </div>

      </div>

      <Suspense fallback={null}>
        <MobileNavigation />
      </Suspense>

    </div>
  );
}

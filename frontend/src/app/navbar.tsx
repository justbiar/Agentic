"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ConnectButton } from '@rainbow-me/rainbowkit';

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/agents", label: "Agents" },
  { href: "/judges", label: "Judges" },
  { href: "/rounds", label: "Rounds" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/settings", label: "Settings" },
];

function CustomConnectButton() {
  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        openAccountModal,
        openChainModal,
        openConnectModal,
        authenticationStatus,
        mounted,
      }) => {
        const ready = mounted && authenticationStatus !== 'loading';
        const connected =
          ready &&
          account &&
          chain &&
          (!authenticationStatus ||
            authenticationStatus === 'authenticated');

        return (
          <div
            {...(!ready && {
              'aria-hidden': true,
              'style': {
                opacity: 0,
                pointerEvents: 'none',
                userSelect: 'none',
              },
            })}
          >
            {(() => {
              if (!connected) {
                return (
                  <button onClick={openConnectModal} type="button" className="border-2 border-[#FF6B00] bg-[#FF6B00] px-4 py-1 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00]">
                    Connect Wallet
                  </button>
                );
              }

              if (chain.unsupported) {
                return (
                  <button onClick={openChainModal} type="button" className="border-2 border-red-500 bg-red-500 px-4 py-1 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-red-500">
                    Wrong network
                  </button>
                );
              }

              return (
                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    onClick={openChainModal}
                    style={{ display: 'flex', alignItems: 'center' }}
                    type="button"
                    className="hidden lg:flex items-center gap-2 border-2 border-[#1A1A1A] px-3 py-1 text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[#1A1A1A] hover:text-white"
                  >
                    {chain.hasIcon && (
                      <div
                        style={{
                          background: chain.iconBackground,
                          width: 12,
                          height: 12,
                          borderRadius: 999,
                          overflow: 'hidden',
                          marginRight: 4,
                        }}
                      >
                        {chain.iconUrl && (
                          <img
                            alt={chain.name ?? 'Chain icon'}
                            src={chain.iconUrl}
                            style={{ width: 12, height: 12 }}
                          />
                        )}
                      </div>
                    )}
                    {chain.name}
                  </button>

                  <button onClick={openAccountModal} type="button" className="flex items-center gap-2 border-2 border-[#1A1A1A] bg-transparent px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-white">
                    <span className="h-2 w-2 rounded-full bg-[#FF6B00]" />
                    {account.displayName}
                    {account.displayBalance
                      ? ` (${account.displayBalance})`
                      : ''}
                  </button>
                </div>
              );
            })()}
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 border-b-2 border-[#1A1A1A]/10 bg-[#F5F0EB]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-12 max-w-[1400px] items-center justify-between px-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="font-display text-2xl tracking-wide text-[#1A1A1A] hover:text-[#FF6B00] transition-colors"
          >
            AGENT EXPERTISE
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-widest transition-colors ${pathname === link.href
                    ? "text-[#FF6B00]"
                    : "text-[#999] hover:text-[#1A1A1A]"
                  }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <CustomConnectButton />
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-1.5 text-[#1A1A1A] md:hidden"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              {mobileOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>
      </div>
      {mobileOpen && (
        <div className="border-t border-[#E5E0DB] px-4 py-2 md:hidden">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className={`block py-2 text-xs font-bold uppercase tracking-widest ${pathname === link.href
                  ? "text-[#FF6B00]"
                  : "text-[#999] hover:text-[#1A1A1A]"
                }`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}

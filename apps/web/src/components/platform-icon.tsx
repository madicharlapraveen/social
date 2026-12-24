"use client";

import type { SupportedPlatformName } from "@social/core";

interface PlatformIconProps {
  platform: SupportedPlatformName;
  className?: string;
}

/**
 * Clean vector brand icons for supported social platforms.
 * Sized cleanly via Tailwind `h-* w-*` classes.
 */
export function PlatformIcon({ platform, className = "h-3.5 w-3.5" }: PlatformIconProps) {
  switch (platform) {
    case "Instagram":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ig-brand-grad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f58529" />
              <stop offset="50%" stopColor="#dd2a7b" />
              <stop offset="100%" stopColor="#8134af" />
            </linearGradient>
          </defs>
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="url(#ig-brand-grad)" strokeWidth="2.1" />
          <circle cx="12" cy="12" r="4.2" stroke="url(#ig-brand-grad)" strokeWidth="2.1" />
          <circle cx="17.2" cy="6.8" r="1.3" fill="#dd2a7b" />
        </svg>
      );

    case "Facebook":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#1877F2" />
          <path
            d="M15.4 13.4l.4-2.7h-2.5V9c0-.7.4-1.4 1.5-1.4h1.1V5.3s-1-.2-2-.2c-2.1 0-3.4 1.3-3.4 3.5v2.1H8.2v2.7h2.3V22h2.8v-8.6h2.1z"
            fill="#ffffff"
          />
        </svg>
      );

    case "LinkedIn":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#0A66C2" />
          <path
            d="M7.6 10.2v7.2M7.6 7.1v.01M11.2 17.4v-4.1c0-1.9 1.1-3.1 2.7-3.1 1.5 0 2.3 1.1 2.3 3v4.2M11.2 10.2v7.2"
            stroke="#ffffff"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "X":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#111827" />
          <path
            d="M7.5 6.8h2.3l3.1 4.3 3.7-4.3h1.4l-4.5 5.2 4.8 6.2H16l-3.4-4.7-4 4.7H7.2l4.7-5.5-4.4-5.9z"
            fill="#ffffff"
          />
        </svg>
      );

    case "YouTube":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="1.8" y="4.5" width="20.4" height="15" rx="4.5" fill="#FF0033" />
          <path d="M10.2 9.1l5.5 2.9-5.5 2.9V9.1z" fill="#ffffff" />
        </svg>
      );
  }
}

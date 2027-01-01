import React from 'react';

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
  inverted?: boolean;
}

/**
 * Custom geometric brand emblem inspired by an Aleppo arch and upward connection.
 */
export const Logo: React.FC<LogoProps> = ({
  className = '',
  showWordmark = true,
  inverted = false,
}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="10"
          fill={inverted ? '#FFFFFF' : '#0E6251'}
        />
        <path
          d="M11 26V17.5C11 13.3579 14.134 10 18 10C21.866 10 25 13.3579 25 17.5V26"
          stroke={inverted ? '#0E6251' : '#FFFFFF'}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M14.5 22L18 18.5L21.5 22"
          stroke={inverted ? '#0E6251' : '#FFFFFF'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="18"
          cy="14.5"
          r="1.75"
          fill={inverted ? '#0E6251' : '#FFFFFF'}
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display text-xl font-bold tracking-tight ${
            inverted ? 'text-white' : 'text-[#0F172A]'
          }`}
        >
          شغلني
        </span>
      )}
    </span>
  );
};

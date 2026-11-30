interface SigilProps {
  size?: number;
  className?: string;
}

export function MimirWellSigil({ size = 18, className }: SigilProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3.5 L14.4 7.5 L12 11.5 L9.6 7.5 Z" />
      <circle cx="12" cy="7.5" r="0.8" fill="currentColor" stroke="none" />
      <path d="M4.5 14.8 C7 12.7 17 12.7 19.5 14.8" />
      <path d="M3 18.6 C6.5 16.1 17.5 16.1 21 18.6" />
    </svg>
  );
}

export function RatatoskrSigil({ size = 18, className }: SigilProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8.5 18.5 C4.2 17.6 3.8 11.4 7 8.4 C8.6 6.9 10.4 7.7 9.8 9.8" />
      <path d="M9.5 18.5 C12.5 18.5 15.2 16.5 15.6 13.4 C15.9 11.2 17.2 9.8 19.2 9 C18 7.5 16.2 7.2 15 8.2 L14.3 6.2 L13.1 8.8 C11.4 10.2 10.1 12.6 10.4 15.4" />
      <path d="M18.8 15.8 V20.2" />
      <path d="M16.5 19.2 H20.5" />
    </svg>
  );
}

export function FimbulwinterSigil({ size = 18, className }: SigilProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3 V21" />
      <path d="M5.6 7.5 L18.4 16.5" />
      <path d="M18.4 7.5 L5.6 16.5" />
      <path d="M9.5 5.4 L12 7.8 L14.5 5.4" />
      <path d="M9.5 18.6 L12 16.2 L14.5 18.6" />
      <circle cx="12" cy="12" r="1.4" />
    </svg>
  );
}

export function NidavellirSigil({ size = 18, className }: SigilProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9.5 H20 L17.5 13.5 H14.5 L15.5 18 H8.5 L9.5 13.5 H6.5 Z" />
      <path d="M6 19.5 H18" />
      <path d="M12 3 V6.5" />
      <path d="M9.5 4.2 L12 6.5 L14.5 4.2" />
      <path d="M5.5 6 L7 7.2" />
      <path d="M18.5 6 L17 7.2" />
    </svg>
  );
}

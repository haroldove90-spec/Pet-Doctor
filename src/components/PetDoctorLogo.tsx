interface PetDoctorLogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

/**
 * Unencapsulated Pet Doctor logo mark — clinical teal cross with negative-space paw.
 * Intentionally has no outer box, circle, or capsule background.
 */
export function PetDoctorLogo({
  size = 36,
  showWordmark = true,
  wordmarkSize = 'md',
  className = '',
}: PetDoctorLogoProps) {
  const textClass =
    wordmarkSize === 'xl'
      ? 'text-3xl sm:text-4xl font-extrabold tracking-tight'
      : wordmarkSize === 'lg'
      ? 'text-2xl font-bold tracking-tight'
      : wordmarkSize === 'sm'
      ? 'text-base font-bold tracking-tight'
      : 'text-lg font-bold tracking-tight';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M44 14C44 8.477 48.477 4 54 4H66C71.523 4 76 8.477 76 14V44H106C111.523 44 116 48.477 116 54V66C116 71.523 111.523 76 106 76H76V106C76 111.523 71.523 116 66 116H54C48.477 116 44 111.523 44 106V76H14C8.477 76 4 71.523 4 66V54C4 48.477 8.477 44 14 44H44V14Z"
          fill="#00796B"
        />
        <path
          d="M44 14C44 8.477 48.477 4 54 4H66C71.523 4 76 8.477 76 14V44H60V14H44Z"
          fill="#1A9785"
          opacity="0.4"
        />
        <ellipse cx="45" cy="49" rx="5.2" ry="6.8" transform="rotate(-22 45 49)" fill="#FFFFFF" />
        <ellipse cx="54.5" cy="41.5" rx="4.8" ry="6.6" transform="rotate(-8 54.5 41.5)" fill="#FFFFFF" />
        <ellipse cx="65.5" cy="41.5" rx="4.8" ry="6.6" transform="rotate(8 65.5 41.5)" fill="#FFFFFF" />
        <ellipse cx="75" cy="49" rx="5.2" ry="6.8" transform="rotate(22 75 49)" fill="#FFFFFF" />
        <path
          d="M60 53.5C52.5 53.5 45.5 59.5 45.5 66.8C45.5 72.2 49.5 75.5 54 75.5C56.8 75.5 58.6 74.2 60 74.2C61.4 74.2 63.2 75.5 66 75.5C70.5 75.5 74.5 72.2 74.5 66.8C74.5 59.5 67.5 53.5 60 53.5Z"
          fill="#FFFFFF"
        />
      </svg>
      {showWordmark && (
        <span className={`font-display whitespace-nowrap ${textClass} text-[#102026]`}>
          Pet <span className="text-[#00796B]">Doctor</span>
        </span>
      )}
    </span>
  );
}

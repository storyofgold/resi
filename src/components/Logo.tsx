interface LogoProps {
  className?: string
}

// Identik dengan ikon resmi Hans Logistik (hans v2/src/components/Logo.tsx)
export default function Logo({ className = 'h-8 w-auto shrink-0' }: LogoProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g transform="translate(18.32 2) scale(0.96)">
        <path d="M29.4 0H52.4L24.6 74.4H0L29.4 0Z" fill="#102636" />
        <path d="M36.5 43.4L66.1 58.4L49.8 100H28.5L43.2 60.6L36.5 43.4Z" fill="#3E7DA3" />
      </g>
    </svg>
  )
}

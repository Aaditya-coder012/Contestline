export default function BrandLogo({ className = 'h-8 w-8' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#17695B" />
      <path
        d="M10.5 11.5L7.5 14.5V21.5L10.5 24.5"
        stroke="#E1EFEA"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25.5 11.5L28.5 14.5V21.5L25.5 24.5"
        stroke="#E1EFEA"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 22L16.2 17.5L19.6 19.6L23.8 13"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="12.8" r="2.3" fill="#FBF0DC" />
    </svg>
  );
}

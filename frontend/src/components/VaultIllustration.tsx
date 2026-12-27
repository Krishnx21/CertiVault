import { useId } from "react";

/** Decorative illustration shared by the sign-in screen and workspace overview. */
export function VaultIllustration() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="vault-illustration" viewBox="0 0 340 240" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-paper`} x1="80" y1="20" x2="240" y2="210" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f4fffc" /><stop offset="1" stopColor="#9edbd2" />
        </linearGradient>
        <linearGradient id={`${id}-shield`} x1="160" y1="100" x2="245" y2="200" gradientUnits="userSpaceOnUse">
          <stop stopColor="#80f0d0" /><stop offset="1" stopColor="#17a89a" />
        </linearGradient>
      </defs>
      <ellipse cx="174" cy="213" rx="126" ry="15" fill="#051e2d" fillOpacity=".24" />
      <g transform="rotate(-13 151 120)">
        <rect x="75" y="37" width="130" height="163" rx="12" fill="#438d91" stroke="#a9e7df" strokeOpacity=".65" />
        <path d="M94 66h71M94 79h89M94 92h60" stroke="#c2f4e7" strokeOpacity=".65" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g transform="rotate(8 190 115)">
        <rect x="119" y="24" width="132" height="172" rx="12" fill="#0c4350" fillOpacity=".3" transform="translate(4 7)" />
        <rect x="119" y="24" width="132" height="172" rx="12" fill={`url(#${id}-paper)`} />
        <rect x="137" y="43" width="28" height="28" rx="7" fill="#168f85" />
        <path d="M151 49l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10v-6l8-3z" stroke="#eafff8" strokeWidth="2" />
        <path d="M138 87h91M138 100h76M138 113h86M138 126h54" stroke="#438c85" strokeOpacity=".55" strokeWidth="4" strokeLinecap="round" />
      </g>
      <path d="M239 130l32 11v23c0 22-15 37-32 45-17-8-32-23-32-45v-23l32-11z" fill="#0a424b" fillOpacity=".35" transform="translate(3 5)" />
      <path d="M239 130l32 11v23c0 22-15 37-32 45-17-8-32-23-32-45v-23l32-11z" fill={`url(#${id}-shield)`} stroke="#b3ffe8" strokeWidth="2" />
      <path d="m226 165 9 9 17-20" stroke="#07554f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M52 100v12m-6-6h12M286 61v10m-5-5h10" stroke="#96e7d4" strokeWidth="2" strokeLinecap="round" />
      <circle cx="294" cy="112" r="3" fill="#96e7d4" /><circle cx="61" cy="155" r="3" fill="#96e7d4" />
    </svg>
  );
}

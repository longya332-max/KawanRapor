interface TutWuriLogoProps {
  className?: string;
  customLogoUrl?: string | null;
}

export function TutWuriLogo({ className = 'w-14 h-14', customLogoUrl }: TutWuriLogoProps) {
  if (customLogoUrl) {
    return (
      <img
        src={customLogoUrl}
        alt="Logo Satuan Pendidikan"
        referrerPolicy="no-referrer"
        className={`${className} object-contain`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      aria-label="Logo Tut Wuri Handayani"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Pentagon shield */}
      <path
        d="M50 6L91 34L75 88H25L9 34L50 6Z"
        fill="#1E3A5F"
        stroke="#0F2744"
        strokeWidth="3"
      />
      <path
        d="M50 12L84 36L70 83H30L16 36L50 12Z"
        fill="none"
        stroke="#E2E8F0"
        strokeWidth="1.5"
      />
      {/* Stylized flame & wings */}
      <path
        d="M50 22C54 28 56 33 50 41C44 33 46 28 50 22Z"
        fill="#FBBF24"
      />
      <path
        d="M27 46C34 45 41 49 47 56C40 57 33 54 27 46Z"
        fill="#FFFFFF"
      />
      <path
        d="M73 46C66 45 59 49 53 56C60 57 67 54 73 46Z"
        fill="#FFFFFF"
      />
      {/* Open book */}
      <path
        d="M32 62C39 60 45 61 50 64C55 61 61 60 68 62V72C61 70 55 71 50 74C45 71 39 70 32 72V62Z"
        fill="#FFFFFF"
      />
      <line x1="50" y1="64" x2="50" y2="74" stroke="#1E3A5F" strokeWidth="1.5" />
    </svg>
  );
}

export function OfficialStamp({ schoolName }: { schoolName: string }) {
  const shortLabel = schoolName.toUpperCase().slice(0, 26);
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-20 h-20 opacity-35 select-none pointer-events-none"
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="54" fill="none" stroke="#1E3A5F" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="48" fill="none" stroke="#1E3A5F" strokeWidth="1" strokeDasharray="3 2" />
      <circle cx="60" cy="60" r="31" fill="none" stroke="#1E3A5F" strokeWidth="1.2" />
      <text
        x="60"
        y="55"
        textAnchor="middle"
        fill="#1E3A5F"
        fontSize="8.5"
        fontWeight="700"
        letterSpacing="0.8"
      >
        TUT WURI
      </text>
      <text
        x="60"
        y="66"
        textAnchor="middle"
        fill="#1E3A5F"
        fontSize="8"
        fontWeight="700"
        letterSpacing="0.6"
      >
        HANDAYANI
      </text>
      <text
        x="60"
        y="102"
        textAnchor="middle"
        fill="#1E3A5F"
        fontSize="6"
        fontWeight="600"
      >
        {shortLabel}
      </text>
    </svg>
  );
}

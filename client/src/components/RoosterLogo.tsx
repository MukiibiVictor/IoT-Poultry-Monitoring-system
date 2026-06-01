/**
 * Rooster logo component — used as the app icon throughout the UI.
 * Renders the rooster SVG at any size.
 */

interface RoosterLogoProps {
  className?: string;
  size?: number;
}

export function RoosterLogo({ className = "", size = 32 }: RoosterLogoProps) {
  return (
    <img
      src="/favicon.png"
      alt="PoultryIoT"
      width={size}
      height={size}
      className={className}
      style={{ objectFit: "cover" }}
    />
  );
}

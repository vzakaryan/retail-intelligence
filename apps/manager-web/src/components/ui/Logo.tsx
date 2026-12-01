/** Retail Intelligence logo mark (price tag with R). Traced from docs/brand/logo-original.png; same paths as apps/stocker-app/src/components/Logo.tsx. */
export const LOGO_COLOR = "#4A2AEB";

export function Logo({ size = 40, color = LOGO_COLOR, className = "" }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="26 28 380 380" className={className} aria-hidden="true">
      <path fill={color} fillRule="evenodd" d="M239.0 41.0 L303.0 41.0 Q395.0 41.0 379.2 131.6 L339.5 360.5 Q334.0 392.0 302.0 392.0 L74.0 392.0 Q40.0 392.0 45.8 358.5 L75.9 185.6 Q80.0 162.0 97.2 145.3 L180.6 64.6 Q205.0 41.0 239.0 41.0 Z M316 101m-28 0a28 28 0 1 0 56 0a28 28 0 1 0-56 0Z M129 157H228C273 157 307 185 307 222C307 248 293 272 264 289L307 351H242L204 291H184V351H129ZM184 203V252H224C239 252 250 241 250 227.5C250 214 239 203 224 203Z" />
    </svg>
  );
}

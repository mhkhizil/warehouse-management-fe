import { cn } from "@/lib/utils";
import { branding, getLogoSrc } from "@/config/branding";

type BrandLogoSize = "xs" | "sm" | "md" | "lg" | "xl";

const LOGO_SIZES: Record<BrandLogoSize, string> = {
  xs: "h-6 w-auto",
  sm: "h-8 w-auto",
  md: "h-10 w-auto",
  lg: "h-16 w-auto",
  xl: "h-24 w-auto",
};

interface BrandLogoProps {
  size?: BrandLogoSize;
  /** Renders the compact mark instead of the full logo */
  mark?: boolean;
  className?: string;
  /** Override the alt text (defaults to "<company> logo") */
  alt?: string;
}

/**
 * The one component allowed to render the brand logo.
 * Swap `branding.logo.*` (or drop new files into `public/`) and every screen
 * follows automatically.
 */
export function BrandLogo({
  size = "md",
  mark = false,
  className,
  alt,
}: BrandLogoProps) {
  const src = mark ? branding.logo.mark || getLogoSrc() : getLogoSrc();

  return (
    <img
      src={src}
      alt={alt ?? branding.logo.alt ?? `${branding.companyName} logo`}
      className={cn(LOGO_SIZES[size], className)}
      draggable={false}
    />
  );
}

interface BrandNameProps {
  className?: string;
  /** Show the short name instead of the full product name */
  short?: boolean;
}

/** Renders the product name from the branding config. */
export function BrandName({ className, short = false }: BrandNameProps) {
  return (
    <span className={cn("font-bold tracking-tight", className)}>
      {short ? branding.appShortName : branding.appName}
    </span>
  );
}

/** Logo + name lockup used in the sidebar / login screen. */
export function BrandLockup({
  size = "md",
  nameClassName,
  className,
}: {
  size?: BrandLogoSize;
  nameClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <BrandLogo size={size} />
      <BrandName className={nameClassName} />
    </div>
  );
}

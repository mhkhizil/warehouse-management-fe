import  { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HeaderProps {
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}

export function Header({
  title,
  description,
  children,
  className,
}: HeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4",
        className
      )}
    >
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        )}
      </div>
      {children && (
        <div className="flex flex-col sm:flex-row gap-2">{children}</div>
      )}
    </div>
  );
}

interface HeaderButtonProps {
  onClick: () => void;
  disabled?: boolean;
  variant?:
    | "default"
    | "outline"
    | "secondary"
    | "destructive"
    | "ghost"
    | "link";
  size?: "default" | "sm" | "lg" | "icon";
  children: ReactNode;
  className?: string;
  title?: string;
}

export function HeaderButton({
  onClick,
  disabled = false,
  variant = "default",
  size = "default",
  children,
  className,
  title,
}: HeaderButtonProps) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      variant={variant}
      size={size}
      className={className}
      title={title}
    >
      {children}
    </Button>
  );
}

interface HeaderActionGroupProps {
  children: ReactNode;
  className?: string;
}

export function HeaderActionGroup({
  children,
  className,
}: HeaderActionGroupProps) {
  return (
    <div className={cn("flex flex-col sm:flex-row gap-2", className)}>
      {children}
    </div>
  );
}

interface HeaderNoticeProps {
  message: string;
  variant?: "info" | "warning" | "error" | "success";
  icon?: ReactNode;
  className?: string;
}

export function HeaderNotice({
  message,
  variant = "info",
  icon,
  className,
}: HeaderNoticeProps) {
  const getVariantStyles = () => {
    switch (variant) {
      case "warning":
        return "border-warning/40 bg-warning/10";
      case "error":
        return "border-destructive/50 bg-destructive/10";
      case "success":
        return "border-success/40 bg-success/10";
      default:
        return "border-info/40 bg-info/10";
    }
  };

  const getIconColor = () => {
    switch (variant) {
      case "warning":
        return "text-warning";
      case "error":
        return "text-destructive";
      case "success":
        return "text-success";
      default:
        return "text-info";
    }
  };

  return (
    <div className={cn("border rounded-lg p-4", getVariantStyles(), className)}>
      <div className="flex items-center gap-2">
        {icon && <div className={getIconColor()}>{icon}</div>}
        <p className="text-sm">{message}</p>
      </div>
    </div>
  );
}

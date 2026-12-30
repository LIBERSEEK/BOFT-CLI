import type { SidebarBrandMarkOwnerProps } from "@deepseek-ai/dsh-client-ui-sidebar/client";
import css from "./Brand.module.css";

export function BoftMark({ size, className }: SidebarBrandMarkOwnerProps & { className?: string }) {
  return (
    <img
      src="/assets/boft-icon.png"
      width={size}
      height={size}
      className={className ? `${css.mark} ${className}` : css.mark}
      alt="BOFT CLI"
      draggable={false}
    />
  );
}

/**
 * Plain-text BOFT CLI sidebar wordmark.
 * @returns the BOFT CLI sidebar wordmark.
 */
export function BoftName() {
  return (
    <span className={css.wordmark} aria-label="BOFT CLI">
      BOFT CLI
    </span>
  );
}

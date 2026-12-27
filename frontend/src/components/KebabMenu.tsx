import { useLayoutEffect, useRef, useState, type ReactNode, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";

interface MenuItem {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface KebabMenuProps {
  items: MenuItem[];
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
}

export default function KebabMenu({ items, position = "bottom-right" }: KebabMenuProps) {
  const [open, setOpen] = useState(false);
  const [coordinates, setCoordinates] = useState<{ top: number; left: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const positioned = coordinates !== null;

  useLayoutEffect(() => {
    if (open && positioned) menu.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
  }, [open, positioned]);

  useLayoutEffect(() => {
    if (!open) return;
    const placeMenu = () => {
      if (!trigger.current || !menu.current) return;
      const anchor = trigger.current.getBoundingClientRect();
      const { width, height } = menu.current.getBoundingClientRect();
      const gap = 6;
      const margin = 8;
      const rightSide = anchor.right + gap;
      const leftSide = anchor.left - gap - width;
      const preferRight = position.endsWith("right");
      const rightFits = rightSide + width <= window.innerWidth - margin;
      const leftFits = leftSide >= margin;
      let left = preferRight
        ? (rightFits || !leftFits ? rightSide : leftSide)
        : (leftFits || !rightFits ? leftSide : rightSide);
      let top = position.startsWith("top") ? anchor.bottom - height : anchor.top;
      if (!rightFits && !leftFits) {
        left = anchor.right - width;
        top = anchor.bottom + gap + height <= window.innerHeight - margin
          ? anchor.bottom + gap
          : anchor.top - gap - height;
      }
      setCoordinates({
        top: Math.max(margin, Math.min(top, window.innerHeight - height - margin)),
        left: Math.max(margin, Math.min(left, window.innerWidth - width - margin)),
      });
    };
    const outside = (event: MouseEvent) => {
      if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    placeMenu();
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", placeMenu);
    window.addEventListener("scroll", placeMenu, true);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", placeMenu);
      window.removeEventListener("scroll", placeMenu, true);
    };
  }, [open, position]);

  const handleMenuKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
  };

  return (
    <>
      <button ref={trigger} type="button" className="icon-button" aria-label="More options"
        aria-expanded={open} aria-haspopup="menu"
        onClick={() => { setCoordinates(null); setOpen(value => !value); }}>
        <MoreVertical size={16} />
      </button>
      {open && createPortal(
        <div ref={menu} className="document-action-menu" role="menu"
          style={{ position: "fixed", top: coordinates?.top ?? 0, left: coordinates?.left ?? 0, visibility: coordinates ? "visible" : "hidden" }}
          onClick={event => event.stopPropagation()} onKeyDown={handleMenuKeys}>
          {items.map(item => (
            <button key={item.label} type="button" role="menuitem" disabled={item.disabled}
              className={item.danger ? "danger" : undefined}
              onClick={() => { setOpen(false); item.onClick(); }}>
              {item.icon}<span>{item.label}</span>
            </button>
          ))}
        </div>, document.body
      )}
    </>
  );
}

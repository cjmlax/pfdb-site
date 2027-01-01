import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface MenuOption<T extends string> { value: T; label: string; icon?: ReactNode; disabled?: boolean; title?: string }

// A button showing the current choice, which opens a menu to pick another. The
// first option is the default (for a filter, no filtering); the button is tinted
// for any other. With `iconOnly` the button is just the choice's icon, untinted.
// Without a `value` it's a menu of actions instead: `text` is the button's, and
// `onChange` runs the one picked.
export default function OptionMenu<T extends string>({ label, options, value, onChange, iconOnly = false, text, disabled = false }: {
  label: string; // names the menu for screen readers, and is an icon button's tooltip
  options: readonly MenuOption<T>[];
  value?: T;
  onChange: (value: T) => void;
  iconOnly?: boolean;
  text?: ReactNode;
  disabled?: boolean;
}) {
  const current = options.find(o => o.value === value);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef  = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    (menu?.querySelector<HTMLElement>('[aria-checked="true"]') ?? menu?.querySelector<HTMLElement>('button:not(:disabled)'))?.focus();
    function onClickOutside(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  function close() {
    setOpen(false);
    btnRef.current?.focus();
  }

  function onMenuKey(e: KeyboardEvent) {
    if (e.key === 'Tab') { setOpen(false); return; }
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = {
      ArrowDown: (at + 1) % items.length,
      ArrowUp:   (at - 1 + items.length) % items.length,
      Home:      0,
      End:       items.length - 1,
    }[e.key];
    if (e.key === 'Escape') close();
    else if (to !== undefined) items[to].focus();
    else return;
    e.preventDefault();
  }

  return (
    <div className="option-menu" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        className={iconOnly ? 'option-menu-icon-btn' : `option-menu-btn${value === undefined || value === options[0].value ? '' : ' active'}`}
        aria-label={iconOnly ? `${label}: ${current?.label}` : undefined}
        title={iconOnly ? label : undefined}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
      >
        {iconOnly ? current?.icon : <>{text ?? current?.label ?? value} <span aria-hidden="true">▾</span></>}
      </button>
      {open && (
        <div className="option-menu-panel" role="menu" aria-label={label} ref={menuRef} onKeyDown={onMenuKey}>
          {options.map(o => (
            <button
              key={o.value}
              type="button"
              role={value === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={value === undefined ? undefined : o.value === value}
              tabIndex={-1}
              disabled={o.disabled}
              title={o.title}
              onClick={() => { onChange(o.value); close(); }}
            >
              {o.icon}{o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

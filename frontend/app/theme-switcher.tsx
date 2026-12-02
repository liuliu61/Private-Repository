'use client';

import { useRef, useState } from 'react';
import { Button, Popover } from 'antd';
import { BgColorsOutlined, CheckOutlined } from '@ant-design/icons';
import { THEME_OPTIONS, useThemeMode } from './theme-provider';

export default function ThemeSwitcher({ iconOnly = false }: { iconOnly?: boolean }) {
  const { theme, setTheme } = useThemeMode();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const moveFocus = (delta: number) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('.theme-menu__item') || []);
    if (items.length === 0) return;
    const index = items.findIndex((el) => el === document.activeElement);
    const next = (index + delta + items.length) % items.length;
    items[next]?.focus();
  };
  const current = THEME_OPTIONS.find((o) => o.key === theme) ?? THEME_OPTIONS[0];

  const content = (
    <div
      className="theme-menu"
      role="radiogroup"
      aria-label="显示模式"
      ref={menuRef}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); moveFocus(1); }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); moveFocus(-1); }
        else if (e.key === 'Home') { e.preventDefault(); menuRef.current?.querySelector<HTMLButtonElement>('.theme-menu__item')?.focus(); }
        else if (e.key === 'End') { e.preventDefault(); const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('.theme-menu__item'); items?.[items.length - 1]?.focus(); }
      }}
    >
      <div className="theme-menu__title">
        <span>显示模式</span>
        <em>LIQUID GLASS</em>
      </div>
      {THEME_OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={theme === o.key}
          className={`theme-menu__item${theme === o.key ? ' is-active' : ''}`}
          onClick={() => {
            setTheme(o.key);
            setOpen(false);
          }}
        >
          <span className={`theme-chip theme-chip--${o.key}`} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="theme-menu__text">
            <b>{o.label}</b>
            <small>{o.desc}</small>
          </span>
          {theme === o.key && <CheckOutlined className="theme-menu__check" />}
        </button>
      ))}
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
      overlayClassName="theme-popover"
    >
      <Button
        type="text"
        icon={<BgColorsOutlined />}
        className="theme-trigger"
        aria-label={`切换显示模式，当前：${current.label}`}
      >
        {!iconOnly && <span className="theme-trigger__label">{current.label}</span>}
      </Button>
    </Popover>
  );
}
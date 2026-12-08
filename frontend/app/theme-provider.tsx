'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ConfigProvider, App as AntdApp, theme as antdTheme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import { apiRequest, getToken } from './utils/api';

// DatePicker 的月份/星期文案来自 dayjs，必须显式设置中文
dayjs.locale('zh-cn');

// 服务端不执行 layout effect，避免 Next.js SSR 告警
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** 四种显示模式，配色取自 liKeYun Liquid Glass UI */
export type ThemeKey = 'grid' | 'aurora' | 'prism' | 'light' | 'auto';
export type ResolvedTheme = 'grid' | 'aurora' | 'prism' | 'light';

export const THEME_OPTIONS: { key: ThemeKey; label: string; desc: string }[] = [
  { key: 'grid', label: '深邃网格', desc: '深蓝网格 · 舞台聚光' },
  { key: 'aurora', label: '深海极光', desc: '青紫极光 · 冷调深海' },
  { key: 'prism', label: '暗夜棱镜', desc: '粉蓝棱镜 · 暗夜折射' },
  { key: 'light', label: '浅色模式', desc: '浅蓝玻璃 · 明亮通透' },
  { key: 'auto', label: '跟随系统', desc: '随设备浅色 / 深色自动切换' },
];

const STORAGE_KEY = 'af-theme';
const DEFAULT_THEME: ThemeKey = 'grid';

type ThemeCtxValue = { theme: ThemeKey; setTheme: (t: ThemeKey) => void };
const ThemeCtx = createContext<ThemeCtxValue>({ theme: DEFAULT_THEME, setTheme: () => {} });

export function useThemeMode() {
  return useContext(ThemeCtx);
}

const darkComponents = {
  Layout: {
    bodyBg: 'transparent',
    headerBg: 'transparent',
    siderBg: 'transparent',
    triggerBg: 'rgba(255,255,255,0.06)',
  },
  Menu: {
    itemBg: 'transparent',
    subMenuItemBg: 'transparent',
    itemColor: '#b7c2d6',
    itemHoverColor: '#ffffff',
    itemHoverBg: 'transparent',
    itemSelectedBg: 'transparent',
    itemSelectedColor: '#ffffff',
    subMenuItemSelectedColor: '#ffffff',
    horizontalItemSelectedColor: '#ffffff',
    popupBg: 'rgba(16,22,42,0.94)',
    darkItemBg: 'transparent',
    darkSubMenuItemBg: 'transparent',
  },
  Table: {
    headerBg: 'rgba(255,255,255,0.05)',
    headerColor: '#8b97ae',
    headerSplitColor: 'transparent',
    rowHoverBg: 'rgba(255,255,255,0.07)',
    borderColor: 'rgba(255,255,255,0.07)',
    colorBgContainer: 'transparent',
    footerBg: 'rgba(255,255,255,0.04)',
    fixedHeaderSortActiveBg: 'rgba(255,255,255,0.07)',
  },
  Card: {
    colorBgContainer: 'rgba(255,255,255,0.072)',
    headerBg: 'transparent',
    headerFontSize: 15,
  },
  Modal: {
    contentBg: 'rgba(16,22,42,0.9)',
    headerBg: 'transparent',
    footerBg: 'transparent',
    titleColor: '#e9eefb',
  },
  Drawer: {
    colorBgElevated: 'rgba(12,18,34,0.94)',
    footerPaddingBlock: 12,
  },
  Select: {
    optionSelectedBg: 'rgba(79,125,255,0.28)',
    optionActiveBg: 'rgba(255,255,255,0.08)',
    selectorBg: 'rgba(255,255,255,0.055)',
    optionSelectedColor: '#ffffff',
  },
  Input: {
    colorBgContainer: 'rgba(255,255,255,0.055)',
    activeBg: 'rgba(255,255,255,0.09)',
    hoverBg: 'rgba(255,255,255,0.08)',
    activeBorderColor: 'rgba(110,168,255,0.7)',
    hoverBorderColor: 'rgba(110,168,255,0.45)',
  },
  InputNumber: {
    colorBgContainer: 'rgba(255,255,255,0.055)',
    activeBg: 'rgba(255,255,255,0.09)',
  },
  DatePicker: {
    colorBgContainer: 'rgba(255,255,255,0.055)',
    activeBg: 'rgba(255,255,255,0.09)',
    cellActiveWithRangeBg: 'rgba(79,125,255,0.22)',
  },
  Tabs: {
    itemColor: '#8b97ae',
    itemHoverColor: '#ffffff',
    itemSelectedColor: '#ffffff',
    inkBarColor: 'transparent',
    horizontalItemPadding: '7px 20px',
  },
  Pagination: {
    itemBg: 'rgba(255,255,255,0.06)',
    itemActiveBg: 'transparent',
    itemLinkBg: 'transparent',
  },
  Form: {
    labelColor: '#b7c2d6',
    labelFontSize: 14,
  },
  Descriptions: {
    labelBg: 'transparent',
    contentBg: 'transparent',
    titleColor: '#e9eefb',
  },
  Alert: {
    colorBgContainer: 'rgba(255,255,255,0.06)',
  },
  Statistic: {
    contentFontSize: 30,
    titleFontSize: 14,
  },
  Dropdown: {
    colorBgElevated: 'rgba(16,22,42,0.92)',
  },
  Tooltip: {
    colorBgSpotlight: 'rgba(20,27,48,0.95)',
    colorTextLightSolid: '#e9eefb',
  },
  Popover: {
    colorBgElevated: 'rgba(16,22,42,0.92)',
  },
  Tag: {
    defaultBg: 'rgba(255,255,255,0.08)',
    defaultColor: '#b7c2d6',
  },
  Collapse: {
    headerBg: 'transparent',
    contentBg: 'transparent',
  },
  Steps: {
    colorTextDescription: '#8b97ae',
  },
  Segmented: {
    itemSelectedBg: 'transparent',
    itemSelectedColor: '#ffffff',
    trackBg: 'rgba(255,255,255,0.05)',
  },
  List: {
    colorSplit: 'rgba(255,255,255,0.07)',
  },
  Empty: {
    colorTextDescription: '#8b97ae',
  },
} as const;

const lightComponents = {
  Layout: {
    bodyBg: 'transparent',
    headerBg: 'transparent',
    siderBg: 'transparent',
    triggerBg: 'rgba(22,34,53,0.05)',
  },
  Menu: {
    itemBg: 'transparent',
    subMenuItemBg: 'transparent',
    itemColor: '#3f4d68',
    itemHoverColor: '#162235',
    itemHoverBg: 'transparent',
    itemSelectedBg: 'transparent',
    itemSelectedColor: '#162235',
    subMenuItemSelectedColor: '#162235',
    horizontalItemSelectedColor: '#162235',
    popupBg: 'rgba(255,255,255,0.96)',
    darkItemBg: 'transparent',
    darkSubMenuItemBg: 'transparent',
  },
  Table: {
    headerBg: 'rgba(22,34,53,0.045)',
    headerColor: '#5a6780',
    headerSplitColor: 'transparent',
    rowHoverBg: 'rgba(22,34,53,0.05)',
    borderColor: 'rgba(22,34,53,0.1)',
    colorBgContainer: 'transparent',
    footerBg: 'rgba(22,34,53,0.04)',
    fixedHeaderSortActiveBg: 'rgba(22,34,53,0.05)',
  },
  Card: {
    colorBgContainer: 'rgba(255,255,255,0.55)',
    headerBg: 'transparent',
    headerFontSize: 15,
  },
  Modal: {
    contentBg: 'rgba(255,255,255,0.94)',
    headerBg: 'transparent',
    footerBg: 'transparent',
    titleColor: '#162235',
  },
  Drawer: {
    colorBgElevated: 'rgba(255,255,255,0.96)',
    footerPaddingBlock: 12,
  },
  Select: {
    optionSelectedBg: 'rgba(59,111,224,0.16)',
    optionActiveBg: 'rgba(22,34,53,0.06)',
    selectorBg: 'rgba(255,255,255,0.62)',
    optionSelectedColor: '#162235',
  },
  Input: {
    colorBgContainer: 'rgba(255,255,255,0.62)',
    activeBg: 'rgba(255,255,255,0.85)',
    hoverBg: 'rgba(255,255,255,0.78)',
    activeBorderColor: 'rgba(59,111,224,0.75)',
    hoverBorderColor: 'rgba(59,111,224,0.5)',
  },
  InputNumber: {
    colorBgContainer: 'rgba(255,255,255,0.62)',
    activeBg: 'rgba(255,255,255,0.85)',
  },
  DatePicker: {
    colorBgContainer: 'rgba(255,255,255,0.62)',
    activeBg: 'rgba(255,255,255,0.85)',
    cellActiveWithRangeBg: 'rgba(59,111,224,0.14)',
  },
  Tabs: {
    itemColor: '#5a6780',
    itemHoverColor: '#162235',
    itemSelectedColor: '#162235',
    inkBarColor: 'transparent',
    horizontalItemPadding: '7px 20px',
  },
  Pagination: {
    itemBg: 'rgba(255,255,255,0.7)',
    itemActiveBg: 'transparent',
    itemLinkBg: 'transparent',
  },
  Form: {
    labelColor: '#3f4d68',
    labelFontSize: 14,
  },
  Descriptions: {
    labelBg: 'transparent',
    contentBg: 'transparent',
    titleColor: '#162235',
  },
  Alert: {
    colorBgContainer: 'rgba(255,255,255,0.6)',
  },
  Statistic: {
    contentFontSize: 30,
    titleFontSize: 14,
  },
  Dropdown: {
    colorBgElevated: 'rgba(255,255,255,0.95)',
  },
  Tooltip: {
    colorBgSpotlight: 'rgba(24,36,58,0.94)',
    colorTextLightSolid: '#ffffff',
  },
  Popover: {
    colorBgElevated: 'rgba(255,255,255,0.95)',
  },
  Tag: {
    defaultBg: 'rgba(22,34,53,0.06)',
    defaultColor: '#3f4d68',
  },
  Collapse: {
    headerBg: 'transparent',
    contentBg: 'transparent',
  },
  Steps: {
    colorTextDescription: '#5a6780',
  },
  Segmented: {
    itemSelectedBg: 'rgba(255,255,255,0.92)',
    itemSelectedColor: '#162235',
    trackBg: 'rgba(255,255,255,0.55)',
  },
  List: {
    colorSplit: 'rgba(22,34,53,0.08)',
  },
  Empty: {
    colorTextDescription: '#5a6780',
  },
} as const;

const darkThemeConfig = {
  algorithm: antdTheme.darkAlgorithm,
  token: {
    colorPrimary: '#6ea8ff',
    colorInfo: '#6ea8ff',
    colorSuccess: '#34d399',
    colorWarning: '#fbbf24',
    colorError: '#fb7185',
    colorBgBase: '#05070f',
    colorBgContainer: 'rgba(255,255,255,0.072)',
    colorBgElevated: 'rgba(16,22,42,0.92)',
    colorBgLayout: 'transparent',
    colorBgSpotlight: 'rgba(20,27,48,0.95)',
    colorText: '#e9eefb',
    colorTextSecondary: '#b7c2d6',
    colorTextTertiary: '#8b97ae',
    colorTextQuaternary: '#6b778f',
    colorBorder: 'rgba(255,255,255,0.14)',
    colorBorderSecondary: 'rgba(255,255,255,0.08)',
    colorSplit: 'rgba(255,255,255,0.08)',
    colorFillSecondary: 'rgba(255,255,255,0.06)',
    colorFillTertiary: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    controlHeight: 36,
    fontSize: 14,
    boxShadow: '0 18px 48px rgba(2,6,20,0.55)',
    boxShadowSecondary: '0 24px 60px rgba(2,6,20,0.7)',
  },
  components: darkComponents,
};

const lightThemeConfig = {
  algorithm: antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: '#3b6fe0',
    colorInfo: '#3b6fe0',
    colorSuccess: '#0f9f6e',
    colorWarning: '#c2870a',
    colorError: '#d9405c',
    colorBgBase: '#eef3fb',
    colorBgContainer: 'rgba(255,255,255,0.62)',
    colorBgElevated: 'rgba(255,255,255,0.95)',
    colorBgLayout: 'transparent',
    colorBgSpotlight: 'rgba(24,36,58,0.94)',
    colorText: '#162235',
    colorTextSecondary: '#3f4d68',
    colorTextTertiary: '#5a6780',
    colorTextQuaternary: '#8592a8',
    colorBorder: 'rgba(22,34,53,0.16)',
    colorBorderSecondary: 'rgba(22,34,53,0.1)',
    colorSplit: 'rgba(22,34,53,0.08)',
    colorFillSecondary: 'rgba(22,34,53,0.05)',
    colorFillTertiary: 'rgba(22,34,53,0.035)',
    borderRadius: 12,
    controlHeight: 36,
    fontSize: 14,
    boxShadow: '0 18px 48px rgba(56,88,140,0.16)',
    boxShadowSecondary: '0 24px 60px rgba(56,88,140,0.22)',
  },
  components: lightComponents,
};

export function resolveTheme(theme: ThemeKey): ResolvedTheme {
  if (theme !== 'auto') return theme;
  if (typeof window === 'undefined') return 'grid';
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'grid';
}

function readStoredTheme(): ThemeKey {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  const saved = window.localStorage.getItem(STORAGE_KEY) as ThemeKey | null;
  return saved && THEME_OPTIONS.some((o) => o.key === saved) ? saved : DEFAULT_THEME;
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeKey>(DEFAULT_THEME);
  // 主题确定前不渲染业务界面：首屏 HTML 用的是服务端默认的深色 token，
  // 若浏览器里存的是浅色主题，React 同步前会出现「白底白字」的瞬间。
  const [ready, setReady] = useState(false);

  const apply = useCallback((next: ThemeKey) => {
    document.documentElement.dataset.theme = resolveTheme(next);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const initial = readStoredTheme();
    setThemeState(initial);
    apply(initial);
    setReady(true);

    // 登录后以服务端偏好为准，实现跨设备同步
    const token = getToken();
    if (!token) return;
    apiRequest<{ theme: string | null }>('/auth/preferences/theme', token)
      .then((res) => {
        const remote = res?.theme as ThemeKey | null | undefined;
        if (!remote || !THEME_OPTIONS.some((o) => o.key === remote)) return;
        if (remote === initial) return;
        setThemeState(remote);
        apply(remote);
        try { window.localStorage.setItem(STORAGE_KEY, remote); } catch { /* ignore */ }
      })
      .catch(() => { /* 未登录或接口不可用时保持本地偏好 */ });
  }, [apply]);

  // 选择「跟随系统」时监听系统浅色/深色变化
  useEffect(() => {
    if (theme !== 'auto' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => apply('auto');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme, apply]);

  const setTheme = useCallback((next: ThemeKey) => {
    setThemeState(next);
    apply(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* localStorage 不可用时仅本次生效 */
    }
    const token = getToken();
    if (token) {
      apiRequest('/auth/preferences/theme', token, { method: 'PUT', body: JSON.stringify({ theme: next }) }).catch(() => {
        /* 同步失败不影响本地切换 */
      });
    }
  }, [apply]);

  const ctx = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  const resolved = resolveTheme(theme);
  const config = resolved === 'light' ? lightThemeConfig : darkThemeConfig;

  return (
    <ThemeCtx.Provider value={ctx}>
      <ConfigProvider locale={zhCN} theme={config as any}>
        <AntdApp>
          <div className="theme-gate" data-ready={ready ? 'true' : 'false'}>{children}</div>
        </AntdApp>
      </ConfigProvider>
    </ThemeCtx.Provider>
  );
}
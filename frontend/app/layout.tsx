import type { Metadata } from 'next';
import './globals.css';
import { ConfigProvider, App as AntdApp, theme } from 'antd';
import LocaleClient from './locale-client';
import zhCN from 'antd/locale/zh_CN';

export const metadata: Metadata = { title: '代理商财务记账与返点结算系统', description: '企业级财务管理平台' };

const liquidGlassTheme = {
  algorithm: theme.darkAlgorithm,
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
  components: {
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
  },
} as const;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="lg-backdrop" aria-hidden="true"><span /><span /><span /><span /></div>
        <LocaleClient>
          <ConfigProvider locale={zhCN} theme={liquidGlassTheme as any}>
            <AntdApp>{children}</AntdApp>
          </ConfigProvider>
        </LocaleClient>
      </body>
    </html>
  );
}
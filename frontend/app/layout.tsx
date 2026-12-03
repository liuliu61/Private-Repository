import type { Metadata } from 'next';
import './globals.css';
import './theme-modes.css';
import ThemeProvider from './theme-provider';

export const metadata: Metadata = { title: '代理商财务记账与返点结算系统', description: '企业级财务管理平台' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-theme="grid">
      <head>
        {/* 首屏前应用已保存的显示模式，避免刷新闪白/闪深 */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('af-theme');if(['grid','aurora','prism','light','auto'].indexOf(t)<0)t='grid';if(t==='auto'){t=(window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches)?'light':'grid';}document.documentElement.dataset.theme=t;}catch(e){}})();",
          }}
        />
      </head>
      <body>
        <div className="lg-backdrop" aria-hidden="true"><span /><span /><span /><span /></div>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
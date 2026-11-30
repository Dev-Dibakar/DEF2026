import { ConfigProvider, theme as antTheme } from 'antd';
import enUS from 'antd/locale/en_US';
import bnBD from 'antd/locale/bn_BD';
import dayjs from 'dayjs';
import 'dayjs/locale/bn';
import { useLang, useTheme } from './i18n';

export default function Localization({ children }) {
  const lang = useLang();
  const mode = useTheme();
  const dark = mode === 'dark';
  dayjs.locale(lang === 'bn' ? 'bn' : 'en');

  return (
    <ConfigProvider
      locale={lang === 'bn' ? bnBD : enUS}
      theme={{
        algorithm: dark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: {
          colorPrimary: '#4f46e5',
          colorLink: '#4f46e5',
          borderRadius: 10,
          fontSize: 14,
          ...(dark
            ? { colorBgLayout: '#0b1020', colorBgContainer: '#141a2e', colorBgElevated: '#1a2140', colorBorderSecondary: '#232b45' }
            : { colorBgLayout: '#f4f6fb', colorText: '#0f172a', colorTextSecondary: '#64748b', colorBorderSecondary: '#e8ecf4' }),
        },
        components: { Menu: { itemBorderRadius: 10 } },
      }}
    >
      {/* key => the whole tree re-renders in the new language */}
      <div key={lang} style={{ minHeight: '100vh' }}>{children}</div>
    </ConfigProvider>
  );
}

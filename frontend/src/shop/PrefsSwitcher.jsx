import { Button, Segmented, Space, Tooltip } from 'antd';
import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { setLang, setTheme, tr, useLang, useTheme } from '@/locale/i18n';

// Language (English / বাংলা) and light / dark switch, used in the header and on the login pages.
export default function PrefsSwitcher({ style }) {
  const lang = useLang();
  const mode = useTheme();
  return (
    <Space style={style}>
      <Segmented size="small" value={lang} onChange={setLang} options={[{ label: 'EN', value: 'en' }, { label: 'বাংলা', value: 'bn' }]} />
      <Tooltip title={mode === 'dark' ? tr('Light mode') : tr('Dark mode')}>
        <Button type="text" shape="circle" icon={mode === 'dark' ? <SunOutlined /> : <MoonOutlined />} onClick={() => setTheme(mode === 'dark' ? 'light' : 'dark')} />
      </Tooltip>
    </Space>
  );
}

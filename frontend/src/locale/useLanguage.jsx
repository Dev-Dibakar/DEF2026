import { tr } from './i18n';
import en_us from './translation/en_us';

// translate('profile_settings') -> "Profile Settings" -> (Bangla when selected)
const label = (key) => {
  const k = String(key);
  const lower = k.toLowerCase().replace(/ /g, '_');
  const base = en_us[lower] || en_us[k] || k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return tr(base);
};

const useLanguage = () => label;
export default useLanguage;

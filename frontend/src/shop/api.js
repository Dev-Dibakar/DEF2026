import axios from 'axios';
import { message } from 'antd';
import { API_BASE_URL } from '@/config/serverApiConfig';
import currency from 'currency.js';
import storePersist from '@/redux/storePersist';
import store from '@/redux/store';
import { tr } from '@/locale/i18n';

// Money follows Settings > Currency Settings (symbol, position, separators, decimals).
const moneyConfig = () => {
  const st = store.getState();
  return (st.settings && st.settings.result && st.settings.result.money_format_settings) ||
    (storePersist.get('settings') || {}).money_format_settings || {};
};
export const fmt = (n) => {
  const m = moneyConfig();
  const symbol = m.currency_symbol === undefined ? '৳' : m.currency_symbol;
  const num = currency(n || 0, {
    separator: m.thousand_sep === undefined ? ',' : m.thousand_sep,
    decimal: m.decimal_sep === undefined ? '.' : m.decimal_sep,
    symbol: '',
    precision: m.cent_precision === undefined ? 2 : m.cent_precision,
  }).format();
  return m.currency_position === 'after' ? `${num} ${symbol}` : `${symbol} ${num}`;
};

const client = axios.create({ baseURL: API_BASE_URL, withCredentials: true });
client.interceptors.request.use((cfg) => {
  const auth = storePersist.get('auth');
  if (auth && auth.current && auth.current.token) cfg.headers.Authorization = `Bearer ${auth.current.token}`;
  return cfg;
});

// Always resolves to the server's JSON ({ success, result, message }) and never throws.
export const api = async (method, url, { data, params, silent } = {}) => {
  try {
    const r = await client({ method, url, data, params });
    if (r.data && r.data.success === false && !silent) message.error(tr(r.data.message));
    return r.data;
  } catch (e) {
    const d = e.response && e.response.data;
    if (e.response && e.response.status === 401) {
      window.location.href = '/logout';
      return { success: false };
    }
    if (!silent) message.error(tr((d && d.message) || e.message));
    return d || { success: false, message: e.message };
  }
};

// List helpers: empty collections come back as success:false, which is not an error here.
export const list = async (url, params) => {
  const r = await api('get', url, { params, silent: true });
  return (r && r.result) || [];
};
export const post = (url, data) => api('post', url, { data });
export const patch = (url, data) => api('patch', url, { data });
export const del = (url) => api('delete', url);

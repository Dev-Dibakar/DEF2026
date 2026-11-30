import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

// EAN-13 when the value is a valid 13-digit code, otherwise Code 128.
export default function Barcode({ value, height = 40, width = 1.6, showText = true }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || !value) return;
    const opts = { height, width, displayValue: showText, fontSize: 12, margin: 0 };
    try {
      JsBarcode(ref.current, value, { ...opts, format: /^\d{13}$/.test(value) ? 'EAN13' : 'CODE128' });
    } catch {
      try { JsBarcode(ref.current, value, { ...opts, format: 'CODE128' }); } catch { /* unprintable value */ }
    }
  }, [value, height, width, showText]);
  return value ? <svg ref={ref} /> : <span style={{ color: '#94a3b8' }}>—</span>;
}

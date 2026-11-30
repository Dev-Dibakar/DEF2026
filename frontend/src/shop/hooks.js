import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectCurrentAdmin } from '@/redux/auth/selectors';
import { list } from './api';

export const useMe = () => {
  const me = useSelector(selectCurrentAdmin) || {};
  return { ...me, isOwner: me.role === 'owner', isEmployee: me.role === 'employee' };
};

export const useList = (url, params) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(params || {});
  const reload = useCallback(async () => {
    setLoading(true);
    setData(await list(url, params));
    setLoading(false);
  }, [url, key]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, loading, reload };
};

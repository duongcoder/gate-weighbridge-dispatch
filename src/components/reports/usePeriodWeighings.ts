import { useCallback, useEffect, useState } from 'react';
import { reportApi, WeighingReportItem } from '../../services/reportApi';
import { usePolling, DEFAULT_POLL_INTERVAL_MS } from '../../hooks/usePolling';

export function usePeriodWeighings(tuNgay: string, denNgay: string) {
  const rangeKey = `${tuNgay}__${denNgay}`;
  const [state, setState] = useState<{ key: string; items: WeighingReportItem[] }>({
    key: '',
    items: [],
  });
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    reportApi
      .getAllWeighingReport({
        tuNgay: tuNgay || undefined,
        denNgay: denNgay || undefined,
      })
      .then((res) => {
        if (!cancelled) {
          setState({ key: rangeKey, items: res.items });
        }
      })
      .catch((err) => {
        console.error('Lỗi tải dữ liệu báo cáo theo kỳ:', err);
        if (!cancelled) {
          setState((prev) => ({ key: rangeKey, items: prev.key === rangeKey ? prev.items : [] }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [tuNgay, denNgay, rangeKey, refreshTick]);

  const refresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  usePolling(() => {
    reportApi
      .getAllWeighingReport({
        tuNgay: tuNgay || undefined,
        denNgay: denNgay || undefined,
      })
      .then((res) => {
        setState({ key: rangeKey, items: res.items });
      })
      .catch(() => {
        /* giữ nguyên dữ liệu hiện có khi polling nền gặp lỗi tạm thời */
      });
  }, DEFAULT_POLL_INTERVAL_MS);

  return {
    items: state.key === rangeKey ? state.items : [],
    loading: state.key !== rangeKey,
    refresh,
  };
}

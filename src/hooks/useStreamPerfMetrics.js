import { useCallback, useRef } from "react";
import {
  createCLSCollector,
  createTTFTMetricPayload,
  reportPerfMetric,
} from "../utils/performance";

const useStreamPerfMetrics = () => {
  const clsTrackerRef = useRef(null);

  const startCLSCollection = useCallback((context = {}) => {
    clsTrackerRef.current = createCLSCollector(context);
  }, []);

  const stopCLSCollection = useCallback((status, extra = {}) => {
    const tracker = clsTrackerRef.current;
    if (!tracker) return;
    const payload = tracker.stop(status, extra);
    if (payload) {
      reportPerfMetric(payload);
    }
    clsTrackerRef.current = null;
  }, []);

  const reportTTFT = useCallback((metrics, context = {}) => {
    reportPerfMetric(createTTFTMetricPayload(metrics, context));
  }, []);

  return {
    startCLSCollection,
    stopCLSCollection,
    reportTTFT,
  };
};

export default useStreamPerfMetrics;

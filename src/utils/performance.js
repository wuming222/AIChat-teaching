const PERF_LOG_PREFIX = "[PerfMetrics]";

const getNow = () => {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
};

const withTimestamp = (payload) => {
  if (payload.timestamp) return payload;
  return {
    ...payload,
    timestamp: Date.now(),
  };
};

// 统一埋点出口：默认打印到控制台，后续可替换成上报接口
export const reportPerfMetric = (payload, logger = console.log) => {
  logger(PERF_LOG_PREFIX, withTimestamp(payload));
};

// 组装 TTFT 指标，统一附加上下文和时间戳
export const createTTFTMetricPayload = (metrics, context = {}) => {
  return withTimestamp({
    ...metrics,
    ...context,
  });
};

// 创建一次流式会话的 CLS 采集器（开始采集 -> stop 时汇总）
export const createCLSCollector = (context = {}) => {
  const tracker = {
    context,
    startedAt: getNow(),
    clsValue: 0,
    shiftCount: 0,
    observer: null,
    stopped: false,
  };

  if (typeof PerformanceObserver !== "undefined") {
    try {
      tracker.observer = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          if (!entry.hadRecentInput) {
            tracker.clsValue += entry.value;
            tracker.shiftCount += 1;
          }
        });
      });
      tracker.observer.observe({ type: "layout-shift" });
    } catch (error) {
      // 部分环境不支持 layout-shift，忽略即可
      tracker.observer = null;
    }
  }

  const stop = (status, extra = {}) => {
    if (tracker.stopped) return null;
    tracker.stopped = true;

    if (tracker.observer) {
      tracker.observer.disconnect();
    }

    const durationMs = Math.round(getNow() - tracker.startedAt);
    return {
      metric: "cls_streaming",
      cls: Number(tracker.clsValue.toFixed(4)),
      layoutShiftCount: tracker.shiftCount,
      durationMs,
      status,
      timestamp: Date.now(),
      ...tracker.context,
      ...extra,
    };
  };

  return {
    stop,
  };
};

import { useEffect, useState } from 'react';

/** Bật sau khi `flag` giữ true liên tục `delayMs`; tắt ngay khi `flag` tắt. Tránh nhấp nháy với việc xong rất nhanh. */
export function useDelayedFlag(flag: boolean, delayMs: number): boolean {
  const [isOn, setIsOn] = useState(false);
  useEffect(() => {
    if (!flag) return;
    const timer = window.setTimeout(() => setIsOn(true), delayMs);
    return () => {
      window.clearTimeout(timer);
      setIsOn(false);
    };
  }, [flag, delayMs]);
  return flag && isOn;
}

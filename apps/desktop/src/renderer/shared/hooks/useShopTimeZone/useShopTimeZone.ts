import { useEffect, useState } from "react";
import { DEFAULT_TIME_ZONE, isValidTimeZone } from "@shopos/core";
import { call } from "../../api/api";

/**
 * The shop's time zone from Settings, for showing dates (001 FR-019a). Until it has loaded, or if
 * it cannot be read or is not a real zone, dates use the default zone, as bills do.
 */
export function useShopTimeZone(): string {
  const [timeZone, setTimeZone] = useState(DEFAULT_TIME_ZONE);

  useEffect(() => {
    let isCurrent = true;
    call("settings.get", {})
      .then((profile) => {
        const isUsable = isCurrent && isValidTimeZone(profile.timeZone);
        return isUsable && setTimeZone(profile.timeZone);
      })
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, []);

  return timeZone;
}

const LOCAL_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?$/;

export function localDateTimeValue(value: string): number | undefined {
  const match = LOCAL_DATE_TIME.exec(value);
  if (!match) {
    return undefined;
  }

  const [, yearText, monthText, dayText, hourText, minuteText, secondText = "0", fraction = "0"] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const milliseconds = Number((fraction + "000").slice(0, 3));
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, milliseconds);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return undefined;
  }
  return date.getTime();
}

export function isValidLocalDateTime(value: string): boolean {
  return localDateTimeValue(value) !== undefined;
}

export function isValidWindow(start: string, end: string): boolean {
  const startValue = localDateTimeValue(start);
  const endValue = localDateTimeValue(end);
  return startValue !== undefined && endValue !== undefined && endValue > startValue;
}

export function isTodayAfternoon(value: string, now: Date): boolean {
  const match = LOCAL_DATE_TIME.exec(value);
  if (!match || !isValidLocalDateTime(value)) {
    return false;
  }

  const [, year, month, day, hour] = match;
  return (
    Number(year) === now.getFullYear() &&
    Number(month) === now.getMonth() + 1 &&
    Number(day) === now.getDate() &&
    Number(hour) >= 12 &&
    Number(hour) < 18
  );
}

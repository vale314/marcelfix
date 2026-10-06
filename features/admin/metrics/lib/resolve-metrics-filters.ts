export type MetricsPeriod = "dia" | "semana" | "mes" | "personalizado";

export type MetricsSearchParams = Record<string, string | string[] | undefined>;

export type ResolvedMetricsFilters = {
  period: MetricsPeriod;
  from: string;
  to: string;
  fromTimestamp: string;
  toExclusiveTimestamp: string;
  branchId: string | null;
  employeeId: string | null;
};

const validPeriods = new Set<MetricsPeriod>([
  "dia",
  "semana",
  "mes",
  "personalizado",
]);

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getFirstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getMexicoToday() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function isValidDate(value: string | undefined): value is string {
  if (!value || !datePattern.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function addDays(value: string, amount: number) {
  const date = new Date(`${value}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + amount);

  return date.toISOString().slice(0, 10);
}

function getPresetRange(period: MetricsPeriod, today: string) {
  if (period === "dia") {
    return {
      from: today,
      to: today,
    };
  }

  if (period === "semana") {
    const start = new Date(`${today}T00:00:00Z`);
    const daysSinceMonday = (start.getUTCDay() + 6) % 7;

    start.setUTCDate(start.getUTCDate() - daysSinceMonday);

    return {
      from: start.toISOString().slice(0, 10),
      to: today,
    };
  }

  return {
    from: `${today.slice(0, 7)}-01`,
    to: today,
  };
}

function getValidUuid(value: string | undefined) {
  return value && uuidPattern.test(value) ? value : null;
}

export function resolveMetricsFilters(
  searchParams: MetricsSearchParams,
): ResolvedMetricsFilters {
  const periodValue = getFirstValue(searchParams.periodo);

  const period =
    periodValue && validPeriods.has(periodValue as MetricsPeriod)
      ? (periodValue as MetricsPeriod)
      : "mes";

  const today = getMexicoToday();
  const presetRange = getPresetRange(period, today);

  const requestedFrom = getFirstValue(searchParams.desde);
  const requestedTo = getFirstValue(searchParams.hasta);

  const hasValidRequestedRange =
    isValidDate(requestedFrom) &&
    isValidDate(requestedTo) &&
    requestedFrom <= requestedTo;

  const from = hasValidRequestedRange ? requestedFrom : presetRange.from;
  const to = hasValidRequestedRange ? requestedTo : presetRange.to;

  const nextDay = addDays(to, 1);

  return {
    period,
    from,
    to,
    fromTimestamp: `${from}T00:00:00-06:00`,
    toExclusiveTimestamp: `${nextDay}T00:00:00-06:00`,
    branchId: getValidUuid(getFirstValue(searchParams.sucursal)),
    employeeId: getValidUuid(getFirstValue(searchParams.empleado)),
  };
}

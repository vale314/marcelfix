const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

export function formatTransferDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : dateFormatter.format(date);
}

export function getTransferEquipmentName(brand: string, model: string) {
  const cleanBrand = brand.trim();
  const cleanModel = model.trim();
  const lowerModel = cleanModel.toLowerCase();
  const lowerBrand = cleanBrand.toLowerCase();

  return lowerModel === lowerBrand || lowerModel.startsWith(`${lowerBrand} `)
    ? cleanModel
    : `${cleanBrand} ${cleanModel}`.trim();
}

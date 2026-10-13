export type EmployeeFolioReceptionPhoto = Readonly<{
  id: string;
  order: number;
  url: string | null;
}>;

export type EmployeeFolioPhysicalCondition = Readonly<{
  inspection: Readonly<{
    damages: ReadonlyArray<string>;
    observations: string | null;
    recordedAt: string;
  }> | null;

  photos: ReadonlyArray<EmployeeFolioReceptionPhoto>;
  photosWarning: string | null;
}>;

export const MAX_WORKSHOP_TRANSFER_BATCH_SIZE = 100;
export const WORKSHOP_TRANSFER_DESTINATION = "Taller Principal";
export const WORKSHOP_TRANSFER_DIRECTION = "sucursal_a_taller";

export type ConfirmedWorkshopTransferItem = Readonly<{
  transferId: string;
  folioId: string;
  folio: string;
  brand: string;
  model: string;
}>;

export type ConfirmedWorkshopTransfer = Readonly<{
  branchId: string;
  branchName: string;
  employeeId: string;
  employeeName: string;
  destination: typeof WORKSHOP_TRANSFER_DESTINATION;
  direction: typeof WORKSHOP_TRANSFER_DIRECTION;
  sentAt: string;
  count: number;
  items: ReadonlyArray<ConfirmedWorkshopTransferItem>;
}>;

export type ConfirmWorkshopTransferState = Readonly<{
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: Readonly<{ employeeNip?: string }>;
  refreshRequired: boolean;
  confirmation: ConfirmedWorkshopTransfer | null;
}>;

export const initialConfirmWorkshopTransferState: ConfirmWorkshopTransferState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  refreshRequired: false,
  confirmation: null,
};
export type Language = "en" | "pcm";
export type TaskType = "airtime" | "transfer" | "sale";
export type RecordStatus = "success" | "failed";

export interface ActivityRecord {
  id: string;
  type: TaskType;
  status: RecordStatus;
  amount: number;
  createdAt: string;
  reference: string;
  summary: string;
  details: Record<string, string | number>;
}

export interface AirtimeDetails {
  network: string;
  phone: string;
  amount: number;
}

export interface TransferDetails {
  recipient: string;
  bank: string;
  accountNumber: string;
  amount: number;
  description: string;
}

export interface SaleDetails {
  item: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

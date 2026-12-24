import type { ActivityRecord, RecordStatus, TaskType } from "../types";

const STORAGE_KEY = "everyday-ai.records.v1";

export interface LoadRecordsResult {
  records: ActivityRecord[];
  error: string | null;
}

function isActivityRecord(value: unknown): value is ActivityRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Partial<ActivityRecord>;
  const validTypes: TaskType[] = ["airtime", "transfer", "sale"];
  const validStatuses: RecordStatus[] = ["success", "failed"];

  return (
    typeof record.id === "string" &&
    validTypes.includes(record.type as TaskType) &&
    validStatuses.includes(record.status as RecordStatus) &&
    typeof record.amount === "number" &&
    Number.isFinite(record.amount) &&
    typeof record.createdAt === "string" &&
    typeof record.reference === "string" &&
    typeof record.summary === "string" &&
    typeof record.details === "object" &&
    record.details !== null
  );
}

export function loadRecords(): LoadRecordsResult {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return { records: [], error: null };

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed) || !parsed.every(isActivityRecord)) {
      throw new Error("Saved activity has an unexpected format.");
    }

    return { records: parsed, error: null };
  } catch (error) {
    console.error("Could not load Everyday AI activity from this browser:", error);
    return {
      records: [],
      error: "Saved activity could not be read. Browser storage may be unavailable or corrupted.",
    };
  }
}

export function saveRecords(records: ActivityRecord[]): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return null;
  } catch (error) {
    console.error("Could not save Everyday AI activity to this browser:", error);
    return "This browser could not save the activity. Check available storage and try again.";
  }
}

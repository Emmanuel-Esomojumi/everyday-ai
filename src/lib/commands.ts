import type { TaskType } from "../types";

export function parseCommand(value: string): TaskType | null {
  const command = value.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ");
  const words = new Set(command.split(/\s+/).filter(Boolean));

  if (
    words.has("airtime") ||
    words.has("recharge") ||
    words.has("topup") ||
    words.has("credit")
  ) {
    return "airtime";
  }

  if (
    words.has("transfer") ||
    words.has("send") ||
    words.has("money") ||
    words.has("bank")
  ) {
    return "transfer";
  }

  if (
    words.has("sale") ||
    words.has("sales") ||
    words.has("sold") ||
    words.has("sell") ||
    words.has("record")
  ) {
    return "sale";
  }

  return null;
}

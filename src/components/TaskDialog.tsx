import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, ChevronLeft, LoaderCircle, X } from "lucide-react";
import { formatDateTime, formatNaira } from "../lib/format";
import {
  isValidAccountNumber,
  normalizeNigerianPhone,
  parsePositiveAmount,
} from "../lib/validation";
import type {
  ActivityRecord,
  AirtimeDetails,
  RecordStatus,
  SaleDetails,
  TaskType,
  TransferDetails,
} from "../types";
import type { Copy } from "../i18n";

interface TaskDialogProps {
  task: TaskType;
  copy: Copy;
  onClose: () => void;
  onComplete: (record: ActivityRecord) => string | null;
}

type Stage = "form" | "review" | "processing" | "result";

const BANKS = [
  "Access Bank",
  "First Bank",
  "GTBank",
  "Kuda",
  "Moniepoint",
  "OPay",
  "UBA",
  "Zenith Bank",
];
const NETWORKS = ["MTN", "Airtel", "Glo", "9mobile"];
const QUICK_AMOUNTS = [100, 200, 500, 1000];

function makeReference(): string {
  const suffix =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `EA-${suffix.toUpperCase()}`;
}

function makeRecord(
  task: TaskType,
  status: RecordStatus,
  amount: number,
  summary: string,
  details: Record<string, string | number>,
): ActivityRecord {
  return {
    id: makeReference(),
    type: task,
    status,
    amount,
    createdAt: new Date().toISOString(),
    reference: makeReference(),
    summary,
    details,
  };
}

export function TaskDialog({
  task,
  copy,
  onClose,
  onComplete,
}: TaskDialogProps) {
  const [stage, setStage] = useState<Stage>("form");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ActivityRecord | null>(null);
  const [network, setNetwork] = useState("MTN");
  const [phone, setPhone] = useState("");
  const [airtimeAmount, setAirtimeAmount] = useState("");
  const [recipient, setRecipient] = useState("");
  const [bank, setBank] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [description, setDescription] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [item, setItem] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [details, setDetails] = useState<Record<string, string | number>>({});
  const timer = useRef<number | null>(null);
  const titleId = `dialog-${task}-title`;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && stage !== "processing") onClose();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, stage]);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const taskTitle =
    task === "airtime" ? copy.airtimeTitle : task === "transfer" ? copy.transferTitle : copy.saleTitle;
  const amount = task === "airtime"
    ? parsePositiveAmount(airtimeAmount, 50_000)
    : task === "transfer"
      ? parsePositiveAmount(transferAmount)
      : parsePositiveAmount(unitPrice, 5_000_000) !== null &&
          Number.isInteger(Number(quantity)) &&
          Number(quantity) > 0
        ? Number(unitPrice) * Number(quantity)
        : null;

  function prepareReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (task === "airtime") {
      if (!normalizeNigerianPhone(phone)) {
        setError(copy.invalidPhone);
        return;
      }
      if (parsePositiveAmount(airtimeAmount, 50_000) === null) {
        setError(copy.invalidAmount);
        return;
      }
      setDetails({ [copy.network]: network, [copy.phone]: normalizeNigerianPhone(phone) ?? phone });
    } else if (task === "transfer") {
      if (!recipient.trim()) {
        setError(copy.invalidRecipient);
        return;
      }
      if (!bank) {
        setError(copy.chooseBank);
        return;
      }
      if (!isValidAccountNumber(accountNumber)) {
        setError(copy.invalidAccount);
        return;
      }
      if (parsePositiveAmount(transferAmount) === null) {
        setError(copy.invalidAmount);
        return;
      }
      setDetails({
        [copy.recipient]: recipient.trim(),
        [copy.bank]: bank,
        [copy.account]: accountNumber,
        [copy.description]: description.trim() || "Not provided",
      });
    } else {
      if (!item.trim()) {
        setError(copy.invalidItem);
        return;
      }
      if (!Number.isInteger(Number(quantity)) || Number(quantity) <= 0) {
        setError(copy.invalidQuantity);
        return;
      }
      if (parsePositiveAmount(unitPrice) === null) {
        setError(copy.invalidAmount);
        return;
      }
      setDetails({
        [copy.item]: item.trim(),
        [copy.quantity]: Number(quantity),
        [copy.unitPrice]: Number(unitPrice),
      });
    }

    setStage("review");
  }

  function makeCurrentRecord(status: RecordStatus): ActivityRecord | null {
    if (task === "airtime") {
      const currentAmount = parsePositiveAmount(airtimeAmount, 50_000);
      if (currentAmount === null) return null;
      const normalizedPhone = normalizeNigerianPhone(phone);
      if (!normalizedPhone) return null;
      const recordDetails: AirtimeDetails = {
        network,
        phone: normalizedPhone,
        amount: currentAmount,
      };
      return makeRecord(
        task,
        status,
        currentAmount,
        `${network} airtime to ${normalizedPhone}`,
        { ...recordDetails },
      );
    }

    if (task === "transfer") {
      const currentAmount = parsePositiveAmount(transferAmount);
      if (currentAmount === null || !isValidAccountNumber(accountNumber)) return null;
      const recordDetails: TransferDetails = {
        recipient: recipient.trim(),
        bank,
        accountNumber: `••••••${accountNumber.slice(-4)}`,
        amount: currentAmount,
        description: description.trim(),
      };
      return makeRecord(
        task,
        status,
        currentAmount,
        `Transfer demo to ${recipient.trim()} at ${bank}`,
        { ...recordDetails },
      );
    }

    const currentUnitPrice = parsePositiveAmount(unitPrice);
    const currentQuantity = Number(quantity);
    if (
      currentUnitPrice === null ||
      !item.trim() ||
      !Number.isInteger(currentQuantity) ||
      currentQuantity <= 0
    ) {
      return null;
    }
    const currentAmount = currentUnitPrice * currentQuantity;
    const recordDetails: SaleDetails = {
      item: item.trim(),
      quantity: currentQuantity,
      unitPrice: currentUnitPrice,
      amount: currentAmount,
    };
    return makeRecord(
      task,
      status,
      currentAmount,
      `${currentQuantity} × ${item.trim()}`,
      { ...recordDetails },
    );
  }

  function finish(status: RecordStatus) {
    const record = makeCurrentRecord(status);
    if (!record) {
      setError(copy.failedProcessing);
      return;
    }

    const persistenceError = onComplete(record);
    if (persistenceError) {
      setError(persistenceError);
      setResult({ ...record, status: "failed" });
    } else {
      setError("");
      setResult(record);
    }
    setStage("result");
  }

  function confirm() {
    setError("");
    setStage("processing");
    timer.current = window.setTimeout(() => {
      timer.current = null;
      finish("success");
    }, 650);
  }

  const isSuccessful = result?.status === "success";

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && stage !== "processing") onClose();
      }}
    >
      <section
        className="dialog-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby="dialog-simulation-note"
      >
        <div className="dialog-header">
          <div>
            <p className="eyebrow">{copy.simulated}</p>
            <h2 id={titleId}>{taskTitle}</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label={copy.close}
            onClick={onClose}
            disabled={stage === "processing"}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <p id="dialog-simulation-note" className="notice notice-soft">
          {task === "airtime"
            ? copy.realNetworkNotice
            : task === "transfer"
              ? copy.realBankNotice
              : copy.localStorageNotice}
        </p>

        {stage === "form" && (
          <form className="workflow-form" onSubmit={prepareReview} noValidate>
            {task === "airtime" && (
              <>
                <label className="field">
                  <span>{copy.network}</span>
                  <select value={network} onChange={(event) => setNetwork(event.target.value)}>
                    {NETWORKS.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>{copy.phone}</span>
                  <input
                    autoComplete="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder={copy.phonePlaceholder}
                    aria-invalid={Boolean(error && error === copy.invalidPhone)}
                  />
                </label>
                <fieldset className="amount-presets">
                  <legend>{copy.quickAmounts}</legend>
                  {QUICK_AMOUNTS.map((preset) => (
                    <button
                      className={`preset-button ${airtimeAmount === String(preset) ? "selected" : ""}`}
                      key={preset}
                      type="button"
                      onClick={() => setAirtimeAmount(String(preset))}
                    >
                      {formatNaira(preset)}
                    </button>
                  ))}
                </fieldset>
                <label className="field">
                  <span>{copy.customAmount}</span>
                  <input
                    type="number"
                    min="1"
                    max="50000"
                    step="1"
                    inputMode="decimal"
                    value={airtimeAmount}
                    onChange={(event) => setAirtimeAmount(event.target.value)}
                  />
                </label>
              </>
            )}

            {task === "transfer" && (
              <>
                <label className="field">
                  <span>{copy.recipient}</span>
                  <input
                    autoComplete="off"
                    value={recipient}
                    onChange={(event) => setRecipient(event.target.value)}
                    placeholder={copy.recipientPlaceholder}
                  />
                </label>
                <label className="field">
                  <span>{copy.bank}</span>
                  <select value={bank} onChange={(event) => setBank(event.target.value)}>
                    <option value="">{copy.chooseBank}</option>
                    {BANKS.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>{copy.account}</span>
                  <input
                    autoComplete="off"
                    inputMode="numeric"
                    maxLength={10}
                    value={accountNumber}
                    onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, ""))}
                    placeholder="0123456789"
                  />
                </label>
                <label className="field">
                  <span>{copy.amountNaira}</span>
                  <input
                    type="number"
                    min="1"
                    max="5000000"
                    step="1"
                    inputMode="decimal"
                    value={transferAmount}
                    onChange={(event) => setTransferAmount(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{copy.description}</span>
                  <input
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder={copy.descriptionPlaceholder}
                  />
                </label>
              </>
            )}

            {task === "sale" && (
              <>
                <label className="field">
                  <span>{copy.item}</span>
                  <input
                    value={item}
                    onChange={(event) => setItem(event.target.value)}
                    placeholder={copy.itemPlaceholder}
                  />
                </label>
                <div className="field-grid">
                  <label className="field">
                    <span>{copy.quantity}</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>{copy.unitPrice}</span>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      inputMode="decimal"
                      value={unitPrice}
                      onChange={(event) => setUnitPrice(event.target.value)}
                    />
                  </label>
                </div>
                <div className="sale-total">
                  <span>{copy.lineTotal}</span>
                  <strong>{formatNaira(amount ?? 0)}</strong>
                </div>
              </>
            )}

            {error && (
              <p className="form-error" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                {error}
              </p>
            )}

            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={onClose}>
                {copy.back}
              </button>
              <button className="button button-primary" type="submit">
                {copy.review}
              </button>
            </div>
          </form>
        )}

        {stage === "review" && (
          <div className="review-panel">
            <h3>{copy.reviewTitle}</h3>
            <dl className="receipt-details">
              {Object.entries(details).map(([label, value]) => (
                <div className="receipt-row" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              {task === "sale" && (
                <div className="receipt-row">
                  <dt>{copy.lineTotal}</dt>
                  <dd>{formatNaira(amount ?? 0)}</dd>
                </div>
              )}
              {task !== "sale" && (
                <div className="receipt-row">
                  <dt>{copy.amount}</dt>
                  <dd>{formatNaira(amount ?? 0)}</dd>
                </div>
              )}
            </dl>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="dialog-actions dialog-actions-stack">
              <button className="button button-primary" type="button" onClick={confirm}>
                {task === "sale" ? copy.saveSale : copy.confirm}
              </button>
              {task !== "sale" && (
                <button
                  className="button button-danger-outline"
                  type="button"
                  onClick={() => finish("failed")}
                >
                  {copy.simulateDecline}
                </button>
              )}
              <button className="button button-secondary" type="button" onClick={() => setStage("form")}>
                <ChevronLeft size={17} aria-hidden="true" />
                {copy.back}
              </button>
            </div>
          </div>
        )}

        {stage === "processing" && (
          <div className="processing-state" role="status" aria-live="polite">
            <LoaderCircle size={34} className="spin" aria-hidden="true" />
            <p>{copy.processing}</p>
          </div>
        )}

        {stage === "result" && result && (
          <div className="result-panel">
            <div className={`result-icon ${isSuccessful ? "result-success" : "result-failed"}`}>
              {isSuccessful
                ? <CheckCircle2 size={30} aria-hidden="true" />
                : <AlertCircle size={30} aria-hidden="true" />}
            </div>
            <h3>{task === "sale" && isSuccessful ? copy.saleComplete : isSuccessful ? copy.success : copy.failed}</h3>
            <p className="result-description">
              {isSuccessful ? copy.successNote : error || copy.declinedNote}
            </p>
            <div className="receipt-card">
              <p className="receipt-heading">{copy.receipt}</p>
              <dl className="receipt-details">
                <div className="receipt-row">
                  <dt>{copy.status}</dt>
                  <dd className={isSuccessful ? "text-success" : "text-danger"}>
                    {isSuccessful ? copy.statusSuccess : copy.statusFailed}
                  </dd>
                </div>
                {Object.entries(result.details)
                  .filter(([label]) => label !== "amount")
                  .map(([label, value]) => (
                    <div className="receipt-row" key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                <div className="receipt-row">
                  <dt>{copy.amount}</dt>
                  <dd>{formatNaira(result.amount)}</dd>
                </div>
                <div className="receipt-row">
                  <dt>{copy.reference}</dt>
                  <dd>{result.reference}</dd>
                </div>
                <div className="receipt-row">
                  <dt>{copy.date}</dt>
                  <dd>{formatDateTime(result.createdAt)}</dd>
                </div>
              </dl>
            </div>
            <button className="button button-primary full-width" type="button" onClick={onClose}>
              {copy.finish}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

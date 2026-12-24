import { AlertCircle, CheckCircle2, Trash2 } from "lucide-react";
import { formatDateTime, formatNaira } from "../lib/format";
import type { ActivityRecord } from "../types";
import type { Copy } from "../i18n";

interface ActivityHistoryProps {
  records: ActivityRecord[];
  copy: Copy;
  salesToday: number;
  onClear: () => void;
}

export function ActivityHistory({
  records,
  copy,
  salesToday,
  onClear,
}: ActivityHistoryProps) {
  return (
    <section className="panel history-panel" aria-labelledby="history-heading">
      <div className="section-heading history-heading">
        <div>
          <p className="eyebrow">{copy.activitySaved}</p>
          <h2 id="history-heading">{copy.allActivity}</h2>
        </div>
        {records.length > 0 && (
          <button className="text-button" type="button" onClick={onClear}>
            <Trash2 size={16} aria-hidden="true" />
            {copy.clearHistory}
          </button>
        )}
      </div>

      <div className="sales-summary">
        <div className="sales-summary-icon" aria-hidden="true">₦</div>
        <div>
          <p>{copy.salesToday}</p>
          <strong>{formatNaira(salesToday)}</strong>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="empty-state">
          <p>{copy.emptyHistory}</p>
          <span>{copy.localStorageNotice}</span>
        </div>
      ) : (
        <ol className="activity-list">
          {records.map((record) => {
            const isSuccess = record.status === "success";
            return (
              <li className="activity-row" key={record.id}>
                <div className={`activity-status ${isSuccess ? "activity-status-success" : "activity-status-failed"}`}>
                  {isSuccess
                    ? <CheckCircle2 size={18} aria-hidden="true" />
                    : <AlertCircle size={18} aria-hidden="true" />}
                </div>
                <div className="activity-details">
                  <strong>{record.summary}</strong>
                  <span>{formatDateTime(record.createdAt)}</span>
                  <small>{record.reference}</small>
                </div>
                <div className="activity-amount">
                  <strong>{formatNaira(record.amount)}</strong>
                  <span className={isSuccess ? "text-success" : "text-danger"}>
                    {isSuccess ? copy.statusSuccess : copy.statusFailed}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bot,
  Check,
  ChevronRight,
  Mic,
  MicOff,
  ShieldCheck,
  Volume2,
  VolumeX,
  WalletCards,
  Wifi,
} from "lucide-react";
import { ActivityHistory } from "./components/ActivityHistory";
import { TaskDialog } from "./components/TaskDialog";
import { getCopy } from "./i18n";
import { formatNaira, isToday } from "./lib/format";
import { parseCommand } from "./lib/commands";
import { loadRecords, saveRecords } from "./services/storage";
import {
  createSpeechRecognition,
  speakText,
  type SpeechRecognitionLike,
} from "./services/voice";
import type { ActivityRecord, Language, TaskType } from "./types";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const taskTypes: TaskType[] = ["airtime", "transfer", "sale"];

function interpolate(template: string, value: string): string {
  return template.replace("{task}", value).replace("{count}", value);
}

export default function App() {
  const initialLoad = useMemo(() => loadRecords(), []);
  const [records, setRecords] = useState<ActivityRecord[]>(initialLoad.records);
  const [storageError, setStorageError] = useState(initialLoad.error);
  const [language, setLanguage] = useState<Language>("en");
  const [activeTask, setActiveTask] = useState<TaskType | null>(null);
  const [command, setCommand] = useState("");
  const [assistantMessage, setAssistantMessage] = useState("");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const copy = getCopy(language);

  useEffect(() => {
    setAssistantMessage(`${copy.greeting} ${copy.examples}`);
  }, [copy.examples, copy.greeting]);

  useEffect(() => {
    document.documentElement.lang = language === "pcm" ? "pcm-NG" : "en-NG";
  }, [language]);

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}service-worker.js`, {
        scope: import.meta.env.BASE_URL,
      })
      .catch((error: unknown) => {
        console.error("Could not register the Everyday AI offline shell:", error);
      });
  }, []);

  useEffect(() => {
    const handleInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handleInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleInstall);
  }, []);

  useEffect(() => {
    return () => {
      recognition.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const salesToday = records
    .filter((record) => record.type === "sale" && record.status === "success" && isToday(record.createdAt))
    .reduce((sum, record) => sum + record.amount, 0);

  const todaySalesCount = records.filter(
    (record) => record.type === "sale" && record.status === "success" && isToday(record.createdAt),
  ).length;

  function respond(message: string) {
    setAssistantMessage(message);
    if (voiceReplies && !speakText(message, language)) {
      setVoiceMessage(copy.voiceReplyUnavailable);
    }
  }

  function beginTask(task: TaskType, announcement?: string) {
    setActiveTask(task);
    respond(announcement ?? `${copy.howTo} ${copy[task]}.`);
    setVoiceMessage("");
  }

  function submitCommand(value = command) {
    const text = value.trim();
    if (!text) {
      respond(copy.notUnderstood);
      return;
    }
    const task = parseCommand(text);
    setCommand("");
    if (!task) {
      respond(`${copy.heard}: “${text}”. ${copy.notUnderstood}`);
      return;
    }
    beginTask(task, `${copy.heard}: “${text}”. ${copy[task]}.`);
  }

  function toggleListening() {
    if (isListening) {
      recognition.current?.stop();
      setIsListening(false);
      return;
    }

    const speechRecognition = createSpeechRecognition();
    if (!speechRecognition) {
      setVoiceMessage(copy.voiceUnavailable);
      respond(copy.voiceUnavailable);
      return;
    }

    recognition.current = speechRecognition;
    speechRecognition.lang = "en-NG";
    speechRecognition.interimResults = false;
    speechRecognition.maxAlternatives = 1;
    speechRecognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
      setIsListening(false);
      if (transcript) {
        setCommand(transcript);
        submitCommand(transcript);
      } else {
        setVoiceMessage(copy.voiceError);
      }
    };
    speechRecognition.onerror = (event) => {
      setIsListening(false);
      const message = event.error === "not-allowed" || event.error === "service-not-allowed"
        ? copy.voiceDenied
        : copy.voiceError;
      setVoiceMessage(message);
      respond(message);
    };
    speechRecognition.onend = () => setIsListening(false);

    try {
      speechRecognition.start();
      setIsListening(true);
      setVoiceMessage(copy.listening);
    } catch (error) {
      console.error("Could not start browser speech recognition:", error);
      setIsListening(false);
      setVoiceMessage(copy.voiceError);
    }
  }

  function toggleVoiceReplies() {
    const enabled = !voiceReplies;
    setVoiceReplies(enabled);
    if (enabled && !speakText(assistantMessage, language)) {
      setVoiceMessage(copy.voiceReplyUnavailable);
    } else {
      setVoiceMessage(enabled ? copy.voiceOn : copy.voiceOff);
      if (!enabled) window.speechSynthesis?.cancel();
    }
  }

  function completeRecord(record: ActivityRecord): string | null {
    const nextRecords = [record, ...records];
    const error = saveRecords(nextRecords);
    if (error) {
      setStorageError(error);
      return copy.failedSave;
    }
    setRecords(nextRecords);
    setStorageError(null);
    const completedMessage = record.status === "success"
      ? record.type === "sale"
        ? `${copy.saleComplete}: ${record.summary}. ${formatNaira(record.amount)}.`
        : `${copy.success}: ${record.summary}. ${copy.successNote}`
      : `${copy.failed}: ${record.summary}. ${copy.declinedNote}`;
    respond(completedMessage);
    return null;
  }

  function clearActivity() {
    const error = saveRecords([]);
    if (error) {
      setStorageError(error);
      return;
    }
    setRecords([]);
    setStorageError(null);
    setConfirmClear(false);
    respond(copy.emptyHistory);
  }

  async function installApp() {
    if (!installPrompt) {
      setVoiceMessage(copy.installUnavailable);
      return;
    }
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  const taskTitle = (task: TaskType) => copy[task];
  const greetingName = language === "pcm" ? "How far!" : "Hello!";
  const totalSalesLabel = interpolate(copy.totalRecorded, String(todaySalesCount));

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="./" aria-label="Everyday AI home">
          <span className="brand-mark" aria-hidden="true"><Bot size={23} /></span>
          <span>
            <strong>{copy.brand}</strong>
            <small>{copy.tagline}</small>
          </span>
        </a>
        <div className="topbar-actions">
          {installPrompt && (
            <button className="install-button" type="button" onClick={installApp}>
              <ArrowUpRight size={16} aria-hidden="true" />
              {copy.install}
            </button>
          )}
          <button
            className="language-toggle"
            type="button"
            onClick={() => {
              const nextLanguage = language === "en" ? "pcm" : "en";
              setLanguage(nextLanguage);
              setVoiceMessage("");
            }}
            aria-label={language === "en" ? copy.language : copy.returnEnglish}
          >
            {language === "en" ? "Pidgin" : "English"}
          </button>
        </div>
      </header>

      {storageError && (
        <div className="storage-alert" role="alert">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>{copy.storageWarning}</strong>
            <p>{storageError || copy.storageWarningText}</p>
          </div>
        </div>
      )}

      <section className="welcome-row">
        <div>
          <p className="eyebrow">EVERYDAY TASKS, MADE SIMPLE</p>
          <h1>{greetingName} <span>{language === "pcm" ? "Wetin we fit do for you?" : "What can I help you do?"}</span></h1>
          <p className="welcome-copy">{copy.howTo}</p>
        </div>
        <div className="privacy-chip">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{copy.localStorageNotice}</span>
        </div>
      </section>

      <section className="assistant-panel panel" aria-labelledby="assistant-heading">
        <div className="assistant-avatar" aria-hidden="true"><Bot size={23} /></div>
        <div className="assistant-content">
          <h2 id="assistant-heading" className="sr-only">Everyday AI assistant</h2>
          <p className="assistant-message" role="status" aria-live="polite">{assistantMessage}</p>
          <div className="command-row">
            <label className="sr-only" htmlFor="command-input">{copy.commandPlaceholder}</label>
            <input
              id="command-input"
              type="text"
              value={command}
              onChange={(event) => setCommand(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") submitCommand();
              }}
              placeholder={copy.commandPlaceholder}
            />
            <button
              className={`icon-button voice-button ${isListening ? "is-listening" : ""}`}
              type="button"
              onClick={toggleListening}
              aria-label={isListening ? copy.stopListening : copy.listen}
              title={isListening ? copy.stopListening : copy.listen}
            >
              {isListening ? <MicOff size={19} aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
            </button>
            <button
              className="icon-button speech-button"
              type="button"
              onClick={toggleVoiceReplies}
              aria-label={voiceReplies ? copy.voiceOn : copy.readAloud}
              aria-pressed={voiceReplies}
              title={voiceReplies ? copy.voiceOn : copy.readAloud}
            >
              {voiceReplies ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
            </button>
            <button className="button button-primary send-button" type="button" onClick={() => submitCommand()}>
              {copy.send}
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
          {(voiceMessage || isListening) && (
            <p className={`voice-status ${isListening ? "voice-status-active" : ""}`} role="status" aria-live="polite">
              {voiceMessage}
            </p>
          )}
          <p className="assistant-hint">{copy.examples}</p>
        </div>
      </section>

      <section className="task-section" aria-labelledby="tasks-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THREE SIMPLE FLOWS</p>
            <h2 id="tasks-heading">{language === "pcm" ? "Choose wetin you wan do" : "Choose a task"}</h2>
          </div>
          <span className="demo-label"><Wifi size={14} aria-hidden="true" /> {copy.simulated}</span>
        </div>
        <div className="task-grid">
          {taskTypes.map((task, index) => (
            <button
              className="task-card"
              key={task}
              type="button"
              onClick={() => beginTask(task)}
              aria-label={interpolate(copy.openTask, taskTitle(task))}
            >
              <span className={`task-icon task-icon-${task}`} aria-hidden="true">
                {task === "airtime"
                  ? <Wifi size={22} />
                  : task === "transfer"
                    ? <WalletCards size={22} />
                    : <Check size={22} />}
              </span>
              <span className="task-copy">
                <strong>{taskTitle(task)}</strong>
                <small>
                  {task === "airtime"
                    ? copy.airtimeDescription
                    : task === "transfer"
                      ? copy.transferDescription
                      : copy.saleDescription}
                </small>
              </span>
              <span className="task-number">0{index + 1}</span>
              <ChevronRight className="task-arrow" size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section className="dashboard-grid" aria-label={copy.recentActivity}>
        <ActivityHistory
          records={records}
          copy={copy}
          salesToday={salesToday}
          onClear={() => setConfirmClear(true)}
        />
        <aside className="panel side-panel">
          <div className="side-panel-icon"><ShieldCheck size={20} aria-hidden="true" /></div>
          <p className="eyebrow">YOUR DATA STAYS LOCAL</p>
          <h2>{language === "pcm" ? "Your demo data stay with you" : "Your demo stays on this device"}</h2>
          <p>{copy.localStorageNotice}</p>
          <div className="side-stat">
            <span>{copy.totalSales}</span>
            <strong>{formatNaira(salesToday)}</strong>
            <small>{totalSalesLabel}</small>
          </div>
          <p className="side-disclaimer">{copy.noRealMoney}</p>
        </aside>
      </section>

      <footer className="app-footer">
        <span>Everyday AI · Lagos, Nigeria</span>
        <span>{copy.noRealMoney}</span>
      </footer>

      {activeTask && (
        <TaskDialog
          key={`${activeTask}-${language}`}
          task={activeTask}
          copy={copy}
          onClose={() => setActiveTask(null)}
          onComplete={completeRecord}
        />
      )}

      {confirmClear && (
        <div className="dialog-backdrop" role="presentation">
          <section className="dialog-card confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="clear-title">
            <h2 id="clear-title">{copy.wipeHistoryTitle}</h2>
            <p>{copy.wipeHistoryBody}</p>
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setConfirmClear(false)}>
                {copy.cancel}
              </button>
              <button className="button button-danger" type="button" onClick={clearActivity}>
                {copy.clear}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

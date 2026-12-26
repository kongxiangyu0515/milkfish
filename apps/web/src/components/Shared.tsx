import { McpConnectModal } from "./McpConnectModal";
import { useI18n } from "../lib/i18n";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Copy, X } from "lucide-react";

type Notice = { message: string; failed?: boolean };
const Feedback = createContext<(notice: Notice) => void>(() => {});

// Keep each live region inside its native dialog so it remains accessible.
export function ActionFeedback({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<Notice>();
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), notice.failed ? 5000 : 2300);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <Feedback.Provider value={setNotice}>
      {children}
      <div className="actionNotice" role="status" aria-live="polite" aria-atomic="true" data-failed={notice?.failed}>
        {notice?.message}
      </div>
    </Feedback.Provider>
  );
}

export function CopyButton({ label, value, subject = label.replace(/^(?:复制|Copy)\s*/i, "") }: {
  label: string; value: string; subject?: string;
}) {
  const { tr } = useI18n();
  const notify = useContext(Feedback);
  return (
    <button
      disabled={!value}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          notify({ message: subject + " " + tr("· 已复制") });
        } catch {
          notify({ message: subject + " " + tr("· 复制失败，请检查剪贴板权限"), failed: true });
        }
      }}
    >
      <Copy size={14} />
      {label}
    </button>
  );
}

export function DownloadButton({ label, subject, disabled, download }: {
  label: string;
  subject: string;
  disabled?: boolean;
  download: () => void | Promise<void>;
}) {
  const { tr } = useI18n();
  const notify = useContext(Feedback);
  return (
    <button disabled={disabled} onClick={async () => {
      try {
        await download();
        notify({ message: subject + " " + tr("· 已开始下载") });
      } catch {
        notify({ message: subject + " " + tr("· 下载失败"), failed: true });
      }
    }}>
      {label}
    </button>
  );
}

export function Modal({
  title,
  close,
  children,
  onKeyDown,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler<HTMLDialogElement>;
}) {
  const { tr } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onKeyDown={onKeyDown}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="row spread">
          <h2>{title}</h2>
          <button data-testid="modal-close" aria-label={tr("关闭")} onClick={close}>
            <X size={16} />
          </button>
        </div>
        <ActionFeedback>{children}</ActionFeedback>
      </section>
    </dialog>
  );
}

export function Connect(props: React.ComponentProps<typeof McpConnectModal>) {
  return <McpConnectModal {...props} />;
}

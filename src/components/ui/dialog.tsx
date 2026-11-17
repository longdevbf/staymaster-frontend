"use client";

/**
 * Hộp xác nhận / nhập lý do dùng chung, thay cho confirm() và prompt() của trình duyệt.
 *
 *   if (!(await confirmDialog({ title: "Huỷ đơn #12?", danger: true }))) return;
 *   const reason = await promptDialog({ title: "Từ chối phòng", label: "Lý do", required: true });
 *   if (reason === null) return; // người dùng bấm Huỷ
 *
 * <DialogHost /> được gắn một lần trong app/layout.tsx.
 */
import { useEffect, useRef, useState } from "react";

interface BaseOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  /** Nút xác nhận màu đỏ (xoá, huỷ, khoá...) */
  danger?: boolean;
}

export interface PromptOptions extends BaseOptions {
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  multiline?: boolean;
  maxLength?: number;
}

type Request =
  | { kind: "confirm"; options: BaseOptions; resolve: (v: boolean) => void }
  | { kind: "prompt"; options: PromptOptions; resolve: (v: string | null) => void };

let enqueue: ((r: Request) => void) | null = null;

export function confirmDialog(options: BaseOptions): Promise<boolean> {
  return new Promise(resolve => {
    if (!enqueue) {
      // DialogHost chưa gắn (không nên xảy ra): dùng hộp của trình duyệt
      resolve(window.confirm([options.title, options.message].filter(Boolean).join("\n\n")));
      return;
    }
    enqueue({ kind: "confirm", options, resolve });
  });
}

export function promptDialog(options: PromptOptions): Promise<string | null> {
  return new Promise(resolve => {
    if (!enqueue) {
      resolve(window.prompt(options.title, options.defaultValue ?? ""));
      return;
    }
    enqueue({ kind: "prompt", options, resolve });
  });
}

export function DialogHost() {
  const [queue, setQueue] = useState<(Request & { seq: number })[]>([]);
  const seq = useRef(0);
  const current = queue[0];

  useEffect(() => {
    enqueue = r => setQueue(q => [...q, { ...r, seq: ++seq.current }] as (Request & { seq: number })[]);
    return () => {
      enqueue = null;
    };
  }, []);

  if (!current) return null;
  return <DialogBox key={current.seq} request={current} onDone={() => setQueue(q => q.slice(1))} />;
}

function DialogBox({ request: current, onDone }: { request: Request; onDone: () => void }) {
  const [value, setValue] = useState(current.kind === "prompt" ? current.options.defaultValue ?? "" : "");
  const { options } = current;
  const prompt = current.kind === "prompt" ? current.options : null;
  const invalid = !!prompt?.required && !value.trim();

  const close = (ok: boolean) => {
    if (current.kind === "confirm") current.resolve(ok);
    else current.resolve(ok ? value.trim() : null);
    onDone();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      onMouseDown={e => {
        if (e.target === e.currentTarget) close(false);
      }}
      onKeyDown={e => {
        if (e.key === "Escape") close(false);
        if (e.key === "Enter" && !prompt?.multiline && !invalid) close(true);
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="app-dialog-title"
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <span className={`material-symbols-outlined mt-0.5 ${options.danger ? "text-red-500" : "text-primary"}`}>
            {options.danger ? "warning" : prompt ? "edit_note" : "help"}
          </span>
          <div className="min-w-0">
            <h3 id="app-dialog-title" className="text-lg font-black text-slate-900">{options.title}</h3>
            {options.message && <p className="text-sm text-slate-500 mt-1 whitespace-pre-line">{options.message}</p>}
          </div>
        </div>

        {prompt && (
          <label className="block">
            {prompt.label && <span className="block text-xs font-bold text-slate-500 mb-1.5">{prompt.label}</span>}
            {prompt.multiline ? (
              <textarea
                autoFocus
                rows={3}
                maxLength={prompt.maxLength ?? 500}
                value={value}
                onChange={e => setValue(e.target.value)}
                placeholder={prompt.placeholder}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            ) : (
              <input
                autoFocus
                maxLength={prompt.maxLength ?? 500}
                value={value}
                onChange={e => setValue(e.target.value)}
                placeholder={prompt.placeholder}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            )}
          </label>
        )}

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => close(false)}
            className="flex-1 py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50">
            {options.cancelText ?? "Huỷ"}
          </button>
          <button type="button" onClick={() => close(true)} disabled={invalid}
            className={`flex-1 py-3 rounded-2xl text-sm font-bold text-white disabled:opacity-40 ${
              options.danger ? "bg-red-600 hover:bg-red-700" : "bg-primary hover:bg-primary/90"
            }`}>
            {options.confirmText ?? "Đồng ý"}
          </button>
        </div>
      </div>
    </div>
  );
}

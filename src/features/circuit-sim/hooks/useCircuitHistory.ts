import { useCallback, useEffect, useState } from 'react';
import { CIRCUIT_PRESETS, cloneDocument } from '../data/presets';
import type { CircuitDocument } from '../types';

const STORAGE_KEY = 'ktit:circuit-sim:v1';
const MAX_HISTORY = 50;

function loadInitialDocument(): CircuitDocument {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CircuitDocument;
      if (
        parsed &&
        (parsed.mode === 'analog' || parsed.mode === 'digital') &&
        Array.isArray(parsed.components) &&
        Array.isArray(parsed.wires)
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted localStorage
  }
  return cloneDocument(CIRCUIT_PRESETS[2].document); // Mặc định mở mạch RC để thấy ngay Oscilloscope
}

interface HistoryState {
  past: CircuitDocument[];
  present: CircuitDocument;
  future: CircuitDocument[];
}

export function useCircuitHistory() {
  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: loadInitialDocument(),
    future: [],
  }));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.present));
    } catch {
      // ignore quota errors
    }
  }, [history.present]);

  /** Ghi nhận một thay đổi mới vào lịch sử Undo */
  const commit = useCallback((updater: (prev: CircuitDocument) => CircuitDocument) => {
    setHistory((h) => {
      const next = updater(h.present);
      if (next === h.present) return h;
      const past = [...h.past, h.present];
      if (past.length > MAX_HISTORY) past.shift();
      return {
        past,
        present: next,
        future: [],
      };
    });
  }, []);

  /** Cập nhật trực tiếp không tạo mốc Undo (dùng khi đang kéo thả linh kiện mượt mà) */
  const replacePresent = useCallback((updater: (prev: CircuitDocument) => CircuitDocument) => {
    setHistory((h) => ({
      ...h,
      present: updater(h.present),
    }));
  }, []);

  /** Đẩy snapshot hiện tại vào past trước khi bắt đầu kéo thả */
  const pushSnapshot = useCallback((snapshot: CircuitDocument) => {
    setHistory((h) => {
      const past = [...h.past, snapshot];
      if (past.length > MAX_HISTORY) past.shift();
      return {
        ...h,
        past,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      return {
        past: [...h.past, h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
  }, []);

  const loadDocument = useCallback((doc: CircuitDocument) => {
    setHistory((h) => ({
      past: [...h.past, h.present].slice(-MAX_HISTORY),
      present: cloneDocument(doc),
      future: [],
    }));
  }, []);

  return {
    doc: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    commit,
    replacePresent,
    pushSnapshot,
    undo,
    redo,
    loadDocument,
  };
}

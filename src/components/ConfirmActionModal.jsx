import { memo, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, RotateCcw, Trash2, X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

/**
 * Hộp thoại xác nhận hành động nhạy cảm (Xóa dữ liệu / Khôi phục mặc định).
 * - Render qua createPortal vào document.body với z-[120] để không bị Sidebar/Header che khuất.
 * - Hỗ trợ phím Esc, bấm nền mờ (backdrop), khóa cuộn nền mobile (useBodyScrollLock)
 *   và mặc định focus vào nút "Hủy bỏ" để đảm bảo an toàn.
 */
const ConfirmActionModal = memo(function ConfirmActionModal({
  isOpen,
  title,
  projectName,
  actionType = 'delete', // 'delete' | 'reset'
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy bỏ',
  onConfirm,
  onCancel,
}) {
  const titleId = useId();
  const cancelButtonRef = useRef(null);

  useBodyScrollLock(isOpen);

  // Tự động focus nút Hủy bỏ (mặc định an toàn) khi mở Modal
  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = window.setTimeout(() => {
      cancelButtonRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  // Đóng nhanh bằng phím Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onCancel]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const resolvedProjectName = String(projectName || '').trim() || 'Dự án mặc định';
  const isResetAction = actionType === 'reset';
  const ConfirmIcon = isResetAction ? RotateCcw : Trash2;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onCancel}
      className="no-print print:hidden fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[88dvh] sm:max-h-[90dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/15 border border-red-500/35 text-red-400 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <h2
              id={titleId}
              className="text-base font-bold text-slate-100 leading-snug"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng hộp thoại xác nhận"
            className="relative z-20 cursor-pointer flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0"
          >
            <X className="h-5 w-5 pointer-events-none" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          <div className="rounded-lg bg-slate-800/80 border border-slate-700/80 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-400 shrink-0">
              Dự án bị ảnh hưởng
            </span>
            <span className="text-sm font-semibold text-slate-100 truncate text-right">
              {resolvedProjectName}
            </span>
          </div>

          <div className="rounded-lg bg-red-950/40 border border-red-500/40 p-3.5 text-sm text-red-200 leading-relaxed">
            Toàn bộ thông số tính toán, kích thước bể chỉnh tay, BOM, Đấu nối tủ
            điện và Nhật ký của dự án{' '}
            <strong className="font-semibold text-red-200 underline decoration-red-400/60 underline-offset-2">
              {resolvedProjectName}
            </strong>{' '}
            sẽ bị {isResetAction ? 'đưa về mặc định' : 'xóa / đưa về mặc định'}.{' '}
            <strong className="font-semibold">
              Hành động này không thể hoàn tác.
            </strong>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 z-20 flex items-center justify-end gap-2.5 bg-slate-900/90 backdrop-blur border-t border-slate-800 px-4 py-3 sm:px-5 sm:py-3.5 shrink-0">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="relative z-20 cursor-pointer select-none min-h-[42px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-medium text-slate-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <span className="pointer-events-none">{cancelLabel}</span>
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="relative z-20 cursor-pointer select-none inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-sm font-semibold !text-white shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <ConfirmIcon className="h-4 w-4 pointer-events-none shrink-0" />
            <span className="pointer-events-none">{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
});

export default ConfirmActionModal;

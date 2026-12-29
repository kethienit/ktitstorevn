import { useRef, type MouseEvent } from 'react';

/**
 * Chỉ đóng modal khi CẢ thao tác nhấn (`mouseDown`) và thả (`click`)
 * đều xảy ra trực tiếp trên lớp nền tối bên ngoài (`backdrop`).
 * Tránh tắt nhầm modal khi người dùng bôi đen chữ trong ô nhập rồi kéo chuột lố ra ngoài.
 */
export function useBackdropClose(onClose: () => void, disabled = false) {
  const startedOnBackdropRef = useRef(false);

  const onMouseDown = (e: MouseEvent<HTMLElement>) => {
    startedOnBackdropRef.current = !disabled && e.target === e.currentTarget;
  };

  const onClick = (e: MouseEvent<HTMLElement>) => {
    if (!disabled && startedOnBackdropRef.current && e.target === e.currentTarget) {
      onClose();
    }
    startedOnBackdropRef.current = false;
  };

  return { onMouseDown, onClick };
}

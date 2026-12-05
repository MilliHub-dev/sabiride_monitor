import { createContext, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Lets a page put its own buttons (period picker, export, …) on the right of
 * the shell header, where the design places them, without the shell knowing
 * about any page.
 */

const SlotContext = createContext<{
  target: HTMLElement | null;
  setTarget: (el: HTMLElement | null) => void;
}>({ target: null, setTarget: () => {} });

export function HeaderSlotProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  return <SlotContext.Provider value={{ target, setTarget }}>{children}</SlotContext.Provider>;
}

/** Rendered once, by the header: the place page actions appear. */
export function HeaderSlotTarget() {
  const { setTarget } = useContext(SlotContext);
  return <div ref={setTarget} style={{ display: 'flex', alignItems: 'center', gap: 10 }} />;
}

/** Rendered by a page: its children move into the header. */
export function HeaderActions({ children }: { children: ReactNode }) {
  const { target } = useContext(SlotContext);
  return target ? createPortal(children, target) : null;
}

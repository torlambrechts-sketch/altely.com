"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./Button";
import { useT } from "./Strings";

/** The one modal. */
export function Modal({ open, onOpenChange, title, children, actions }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  const t = useT();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[var(--scrim)]" />
        <Dialog.Content className="fixed left-1/2 top-16 z-[61] w-[min(560px,92vw)] -translate-x-1/2 rounded-[18px] bg-white shadow-pop" aria-describedby={undefined}>
          <div className="flex items-center justify-between border-b border-bd px-6 py-4">
            <Dialog.Title className="text-[20px] font-bold text-ink">{title}</Dialog.Title>
            <Dialog.Close className="grid h-8 w-8 place-items-center rounded-btn text-mut hover:bg-soft" aria-label={t("common.close")}>×</Dialog.Close>
          </div>
          {children && <div className="flex flex-col gap-4 px-6 py-5 text-[15px] text-t2">{children}</div>}
          {actions && <div className="flex justify-end gap-2 border-t border-bd px-6 py-4">{actions}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Confirm before deleting anything. */
export function ConfirmDelete({ open, onOpenChange, title, body, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; body: string; onConfirm: () => void }) {
  const t = useT();
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      actions={
        <>
          <Button onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button variant="danger" onClick={() => { onConfirm(); onOpenChange(false); }}>{t("common.delete")}</Button>
        </>
      }
    >
      <p className="m-0">{body}</p>
    </Modal>
  );
}

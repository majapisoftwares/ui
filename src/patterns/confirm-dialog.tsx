"use client";

import * as React from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { toastError } from "../components/ui/toast";
import { defineMessages, useMessages } from "../lib/i18n";

const messages = defineMessages({
  en: { cancel: "Cancel", confirm: "Confirm" },
  "pt-BR": { cancel: "Cancelar", confirm: "Confirmar" },
});

export type ConfirmOptions = {
  /** The question, naming what is affected: "Remove “Untitled note”?" */
  title: React.ReactNode;
  /** Only when it adds something, e.g. that it can't be undone. */
  description?: React.ReactNode;
  /** The confirming button's label, the action's verb ("Remove"). */
  action?: string;
  cancel?: string;
  /** Destructive by default: confirmation exists for actions that lose data. */
  variant?: "destructive" | "default";
};

/**
 * Asks before an action that can't be taken back (remove, revoke, cancel). The
 * dialog stays open while `onConfirm` runs; a failure becomes a toast and the
 * dialog stays open to try again.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  onFailure = toastError,
  title,
  description,
  action,
  cancel,
  variant = "destructive",
}: ConfirmOptions & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => unknown;
  onFailure?: (failure: unknown) => void;
}) {
  const t = useMessages(messages);
  const [pending, setPending] = React.useState(false);
  const confirm = async () => {
    setPending(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (failure) {
      onFailure(failure);
    } finally {
      setPending(false);
    }
  };
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {cancel ?? t.cancel}
          </AlertDialogCancel>
          <Button
            type="button"
            variant={variant}
            disabled={pending}
            onClick={() => void confirm()}
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {action ?? t.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

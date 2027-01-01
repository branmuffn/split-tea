"use client";

import { useRef } from "react";
import type { FormState } from "@/app/auth/actions";
import { Sheet } from "@/components/sheet";
import { Button, FormMessage, Input, Label } from "@/components/ui";
import { useSafeAction } from "@/components/use-safe-action";
import { MAX_NAME } from "@/lib/names";

// "Rename" beside someone who was added by name and hasn't joined yet (Brian, 2026-12-31).
export function RenameStandIn({ action, id, name }: { action: (prev: FormState, formData: FormData) => Promise<FormState>; id: string; name: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const { state, formAction, pending, submit } = useSafeAction(action, { onDone: () => sheet.current?.close() });
  return (
    <>
      <Button type="button" variant="ghost" aria-label={`Rename ${name}`} className="text-xs max-sm:px-3 max-sm:text-sm" onClick={() => sheet.current?.showModal()}>
        Rename
      </Button>
      <Sheet ref={sheet} title={`Rename ${name}`}>
        <form action={formAction} onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor={`rename-${id}`}>Their name</Label>
            <Input key={name} id={`rename-${id}`} name="name" defaultValue={name} maxLength={MAX_NAME} autoComplete="off" required />
          </div>
          <FormMessage state={state} />
          <Button type="submit" disabled={pending} className="min-h-11 w-full">{pending ? "Saving…" : "Save name"}</Button>
        </form>
      </Sheet>
    </>
  );
}

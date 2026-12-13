"use client";

import Link from "next/link";
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyTitle,
} from "@majapisoftwares/ui/components/empty";
import { Button } from "@majapisoftwares/ui/components/button";
import { useMessages } from "@majapisoftwares/ui/lib/i18n";
import { useDocumentTitle } from "@majapisoftwares/ui/patterns/preferences";
import { appName } from "@/lib/app";
import { messages } from "@/messages";

export function NotFoundView() {
  const t = useMessages(messages);
  useDocumentTitle(`${t.notFound} · ${appName}`);
  return (
    <Empty className="min-h-svh">
      <EmptyHeader>
        <EmptyTitle>{t.notFound}</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link href="/" />}>
          {t.home}
        </Button>
      </EmptyContent>
    </Empty>
  );
}

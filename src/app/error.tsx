"use client";

import { useEffect } from "react";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { it } from "@/messages/it";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Screen>
      <h1 className="titolo">{it.failure.title}</h1>
      <p>{it.failure.text}</p>
      <Button onClick={() => retry()} wide>
        {it.failure.retry}
      </Button>
    </Screen>
  );
}

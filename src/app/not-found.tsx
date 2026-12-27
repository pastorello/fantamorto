import { ButtonLink } from "@/components/button";
import { Screen } from "@/components/screen";
import { it } from "@/messages/it";

export default function NotFound() {
  return (
    <Screen>
      <h1 className="titolo">{it.notFound.title}</h1>
      <p>{it.notFound.text}</p>
      <ButtonLink href="/" wide>
        {it.notFound.home}
      </ButtonLink>
    </Screen>
  );
}

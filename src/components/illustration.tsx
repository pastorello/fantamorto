import Image from "next/image";
import cipresso from "./illustrations/cipresso.svg";
import clessidra from "./illustrations/clessidra.svg";
import cornetto from "./illustrations/cornetto.svg";
import lumino from "./illustrations/lumino.svg";

// Disegni provvisori del design system. Per cambiarne uno basta sostituire il file con lo stesso nome.
const drawings = { cipresso, clessidra, cornetto, lumino };

type Props = { name: keyof typeof drawings; size?: 64 | 128 };

/** Accompagna sempre un testo che dice la stessa cosa, quindi i lettori di schermo la saltano. */
export function Illustration({ name, size = 128 }: Props) {
  return <Image src={drawings[name]} width={size} height={size} alt="" unoptimized />;
}

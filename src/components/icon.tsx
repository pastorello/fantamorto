const paths = {
  indietro: "M14 5l-7 7 7 7",
  avanti: "M10 5l7 7-7 7",
  cerca: "M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13M15.500 15.500L21 21",
  aggiungi: "M12 4v16M4 12h16",
  classifica: "M3 21h18M4 21v-7h5M9 21V6h6v15M15 11h5v10",
  squadre: "M12 2.500a5 6.500 0 1 0 0 13a5 6.500 0 0 0 0-13M4 21h16M8 21v-2h8v2",
  regole: "M5 3h14v18H5zM9 8h6M9 12h6M9 16h3",
  attenzione: "M12 3L22 20H2zM12 10v4M12 17v.5",
  fatto: "M4 12.500l5 5L20 6.500",
  persona: "M12 3a4.500 4.500 0 1 0 0 9a4.500 4.500 0 0 0 0-9M4 21v-1.500c0-3 3-4.500 8-4.500s8 1.500 8 4.500v1.500",
} as const;

export function Icon({ name, size = 24 }: { name: keyof typeof paths; size?: 18 | 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      style={{ flex: "none", display: "block" }}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

/** Every screen has its own address, so links, reload and the back button all work. */
const PATHS = { home: "", job: "job", needs: "requirements", people: "candidates", history: "history" };
export type Screen = keyof typeof PATHS;

export const viewParams = () => Object.values(PATHS).map((x) => ({ view: x ? [x] : [] }));
/** `root` is the address of a language's home page: "/" or "/en". */
export const pathOf = (root: string, screen: Screen) => `${root.replace(/\/$/, "")}/${PATHS[screen]}`.replace(/(.)\/$/, "$1");
export function screenAt(path: string): Screen {
  const tail = path.replace(/^\/en(?=\/|$)/, "").replace(/\//g, "");
  return (Object.keys(PATHS) as Screen[]).find((x) => PATHS[x] === tail) ?? "home";
}

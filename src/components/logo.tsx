import { Illustration } from "./illustration";

/** Il marchio: per ora il cornetto. Le icone dell'app nascono dallo stesso file, con `npm run icons`. */
export function Logo() {
  return <Illustration name="cornetto" size={64} />;
}

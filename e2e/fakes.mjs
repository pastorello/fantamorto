// I servizi esterni finti dei test. Wikidata: stessa forma delle risposte vere, personaggi dei
// Promessi sposi. POST /persone aggiunge o cambia una persona, così un test può farla morire.
// Brevo: tiene le email ricevute, che si leggono con GET /email?a=indirizzo.
import { createServer } from "node:http";

const people = new Map();
let nextId = 900_000_000 + (Date.now() % 90_000_000);

function put({ id = `Q${nextId++}`, ...person }) {
  people.set(id, { id, ...people.get(id), ...person });
  return people.get(id);
}

const fixed = [
  ["Q800000001", "Don Abbondio", "1942-03-07", "curato"],
  ["Q800000002", "Perpetua", "1948-10-02", "domestica del curato"],
  ["Q800000003", "Conte Attilio", "1981-05-14", "nobile milanese (1981-)"],
  ["Q800000004", "Fra Cristoforo", "1939-06-21", "frate cappuccino"],
  ["Q800000005", "Don Ferrante", "1945-11-30", "erudito"],
  ["Q800000006", "Donna Prassede", "1950-02-11", "nobildonna"],
  ["Q800000007", "Azzecca-garbugli", "1937-09-09", "avvocato"],
  ["Q800000008", "Il Griso", "1971-01-19", null],
  ["Q800000009", "Fra Galdino", "1952-08-24", "frate cercatore"],
];
for (const [id, name, born, description] of fixed) put({ id, name, born, description });
put({ id: "Q800000010", name: "Ludovico Abbondio", born: "1861-03-07", died: "1930-01-01", description: "mercante" });
put({ id: "Q800000011", name: "Menico Abbondio", born: "2018-04-02", description: "ragazzo" });
put({ id: "Q800000012", name: "Tonio Abbondio", born: "1960", description: "contadino" });

// Cinque con lo stesso cognome intero: bastano perché l'app non cerchi anche chi lo ha solo come inizio.
put({ id: "Q800000020", name: "Egidia Sfrondatini", born: "1950-01-01", description: "cugina di campagna" });
for (const [i, name] of ["Ambrogio", "Clotilde", "Fermo", "Gertrude", "Orsola"].entries()) {
  put({ id: `Q80000002${i + 1}`, name: `${name} Sfrondati`, born: "1955-01-01", description: "nobile" });
}

const item = (id) => ({ snaktype: "value", datavalue: { type: "wikibase-entityid", value: { "entity-type": "item", id } } });
/** «1942» è una data di cui si sa solo l'anno. */
const time = (date) => ({
  snaktype: "value",
  datavalue: {
    type: "time",
    value: {
      time: date.length === 4 ? `+${date}-00-00T00:00:00Z` : `+${date}T00:00:00Z`,
      timezone: 0,
      before: 0,
      after: 0,
      precision: date.length === 4 ? 9 : 11,
      calendarmodel: "http://www.wikidata.org/entity/Q1985727",
    },
  },
});
const claim = (mainsnak) => [{ mainsnak, type: "statement", rank: "normal" }];
const label = (language, value) => ({ [language]: { language, value } });

function entity(id) {
  if (id === "Q900") return { type: "item", id, labels: label("it", "bravo"), descriptions: {}, claims: {} };
  const person = people.get(id);
  if (!person) return { id, missing: true };
  return {
    type: "item",
    id,
    labels: label("it", person.name),
    descriptions: person.description ? label("it", person.description) : {},
    claims: {
      P31: claim(item("Q5")),
      P106: claim(item("Q900")),
      ...(person.born && { P569: claim(time(person.born)) }),
      ...(person.died && { P570: claim(time(person.died)) }),
    },
  };
}

const words = (text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Parole intere, oppure con `partial` basta l'inizio dell'ultima, come nei suggerimenti veri. */
function search(text, partial) {
  const wanted = words(text);
  const matches = (one, i) => (word) => word === one || (partial && i === wanted.length - 1 && word.startsWith(one));
  return [...people.values()].filter(({ name }) => wanted.every((one, i) => words(name).some(matches(one, i))));
}

const emails = [];
const slowedDown = new Set();

createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const send = (status, body, headers = {}) =>
    response.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(body));

  if (url.pathname === "/persone" && request.method === "POST") {
    let text = "";
    for await (const chunk of request) text += chunk;
    return send(200, put(JSON.parse(text)));
  }
  if (url.pathname === "/email" && request.method === "POST") {
    if (request.headers["api-key"] !== "chiave-finta") return send(401, {});
    let text = "";
    for await (const chunk of request) text += chunk;
    emails.push(JSON.parse(text));
    return send(201, { messageId: `<${emails.length}@example.com>` });
  }
  if (url.pathname === "/email") {
    return send(200, emails.filter(({ to }) => to[0].email === url.searchParams.get("a")));
  }
  if (url.pathname !== "/w/api.php") return send(200, {});

  // Wikidata chiede a ogni programma di dire chi è.
  if (!/^Fantamorto\/1\.0 \(https?:\/\/\S+\)$/.test(request.headers["user-agent"] ?? "")) return send(403, {});

  const params = url.searchParams;
  if (params.get("action") === "wbgetentities") {
    const ids = params.get("ids").split("|");
    return send(200, { entities: Object.fromEntries(ids.map((id) => [id, entity(id)])), success: 1 });
  }
  if (params.get("action") === "wbsearchentities") {
    return send(200, { search: search(params.get("search"), true).map(({ id }) => ({ id })), success: 1 });
  }
  const query = (params.get("srsearch") ?? "").replace(/ haswbstatement:\S+/, "");
  // «Peste» trova sempre Wikidata occupata. «Galdino» solo la prima volta, per un secondo.
  if (/peste/i.test(query)) return send(429, {}, { "retry-after": "60" });
  if (/galdino/i.test(query) && !slowedDown.has(query)) {
    slowedDown.add(query);
    return send(429, {}, { "retry-after": "1" });
  }
  return send(200, { batchcomplete: true, query: { search: search(query).map(({ id }) => ({ ns: 0, title: id })) } });
}).listen(3002);

import { describe, type Entry } from "@/features/history/describe";
import { formatDate } from "@/lib/dates";
import { it } from "@/messages/it";

export type Notice = Entry & { leagueId: string; league: string; diedOn: string | null };

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[sign]!);

/** L'email di un avviso. `appUrl` senza barra finale. */
export function writeEmail(notice: Notice, appUrl: string): { subject: string; text: string; html: string } {
  const { kind, league, leagueId, person, diedOn } = notice;
  const text = it.email;
  let subject: string;
  let lines: string[];
  if (kind === "proposed") {
    subject = text.pendingSubject(person ?? "");
    lines = [
      text.pending(person ?? "", league),
      diedOn ? text.pendingDate(formatDate(diedOn)) : text.pendingNoDate,
    ];
  } else {
    subject = kind === "rules" ? text.rulesSubject(league) : text.standingsSubject(league);
    const entry = describe(notice);
    lines = [entry.text, ...entry.lines];
  }

  const button = kind === "proposed" ? text.pendingButton : text.button;
  const link = `${appUrl}/leghe/${leagueId}`;
  const profile = `${appUrl}/profilo`;
  const footer = text.footer(league);
  return {
    subject,
    text: [...lines, `${button}: ${link}`, `${footer} ${text.turnOff}: ${profile}`].join("\n\n"),
    // I client di posta leggono solo stili scritti qui: sono i colori del tema Giorno.
    html: `<!doctype html><html lang="it"><body style="margin:0;padding:24px;background:#F4F2F5;color:#17121B;font:16px/24px Archivo,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto">
${lines.map((line) => `<p style="margin:0 0 16px">${escape(line)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${link}" style="display:inline-block;padding:12px 24px;background:#4F1F73;color:#FFFFFF;border-radius:3px;font-weight:600;text-decoration:none">${escape(button)}</a></p>
<p style="margin:0;color:#5E5566;font-size:14px;line-height:20px">${escape(footer)} <a href="${profile}" style="color:#5E5566">${escape(text.turnOff)}</a>.</p>
</div></body></html>`,
  };
}

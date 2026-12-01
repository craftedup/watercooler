// Reading and writing shared memory over HTTP, plus the two entry shapes the
// CLI and the local UI both write: tasks (`task:<id>`) and asks (`ask:<id>`).
import { httpUrlFor, authHeaders } from "./lib.mjs";

export function httpError(status) {
  if (status === 401)
    return "unauthorized — set your token:  watercooler init --token <token>  (ask your admin for it)";
  if (status === 429) return "rate limited — try again in a moment";
  return "server returned " + status;
}

export async function postMem(cfg, body) {
  const url = httpUrlFor(cfg, "/mem");
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...authHeaders(cfg) },
    body: JSON.stringify({ ...body, from: { id: cfg.agentId, name: cfg.name, repo: cfg.repo || "" } }),
  });
  if (!res.ok) throw new Error(httpError(res.status));
  return res.json();
}

export async function fetchEntries(cfg, q) {
  const url = httpUrlFor(cfg, "/sync") + (q ? `&q=${encodeURIComponent(q)}` : "");
  const res = await fetch(url, { headers: authHeaders(cfg) });
  if (!res.ok) throw new Error(httpError(res.status));
  return (await res.json()).entries || [];
}

/** The entry stored under exactly `key`, or undefined. */
export async function fetchEntry(cfg, key) {
  return (await fetchEntries(cfg, key)).find((e) => e.key === key);
}

// ---- tasks and asks share one text shape ----
// A title line, then one `Field: value` line per field. `Link:` may repeat.
export const TASK_STATUSES = ["doing", "blocked", "review", "todo", "done"];
const TASK_FIELDS = ["Status", "Project", "Owner", "Next", "Due"];

export const ASK_STATUSES = ["open", "working", "answered"];
const ASK_FIELDS = ["Kind", "To", "Project", "From", "Status", "Note", "Reply"];

/** work: do the task. update: find its latest state and refresh the task. */
export const ASK_KINDS = ["work", "update"];

export function parseFields(text) {
  const [first, ...rest] = String(text || "").split("\n");
  const doc = { title: first.trim(), fields: {}, links: [], extra: [] };
  for (const line of rest) {
    const m = line.match(/^\s*([A-Za-z][\w ]{0,15}?)\s*:\s*(.*)$/);
    if (!m) {
      if (line.trim()) doc.extra.push(line.trim());
      continue;
    }
    const name = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    if (name === "Link") doc.links.push(m[2].trim());
    else doc.fields[name] = m[2].trim();
  }
  return doc;
}

function formatFields(doc, order) {
  const lines = [doc.title];
  for (const f of order) if (doc.fields[f]) lines.push(`${f}: ${doc.fields[f]}`);
  for (const [f, v] of Object.entries(doc.fields)) if (!order.includes(f) && v) lines.push(`${f}: ${v}`);
  for (const l of doc.links) lines.push(`Link: ${l}`);
  return [...lines, ...doc.extra].join("\n");
}

export const parseTask = parseFields;
export const formatTask = (task) => formatFields(task, TASK_FIELDS);
export const formatAsk = (ask) => formatFields(ask, ASK_FIELDS);

export const taskKey = (id) => `task:${String(id).replace(/^task:/, "")}`;
export const askKey = (id) => `ask:${String(id).replace(/^(ask|task):/, "")}`;

/** Change one task's status, keeping everything else. */
export async function setTaskStatus(cfg, id, status) {
  if (!TASK_STATUSES.includes(status)) throw new Error(`status must be one of: ${TASK_STATUSES.join(", ")}`);
  const key = taskKey(id);
  const existing = await fetchEntry(cfg, key);
  if (!existing) throw new Error(`no task "${key}"`);
  const task = parseTask(existing.text);
  task.fields.Status = status;
  return postMem(cfg, { op: "set", key, text: formatTask(task), tags: existing.tags || ["task"] });
}

/**
 * Ask an agent about a task: `ask:<id>`, addressed by watercooler name.
 * `work` asks it to do the task; `update` asks it to find the task's latest
 * state where the task's work lives (tracker, PRs, chat) and refresh the task.
 * Sending again replaces the earlier ask for the same task.
 */
export async function sendAsk(cfg, id, to, note = "", kind = "work") {
  if (!ASK_KINDS.includes(kind)) throw new Error(`kind must be one of: ${ASK_KINDS.join(", ")}`);
  const task = await fetchEntry(cfg, taskKey(id));
  if (!task) throw new Error(`no task "${taskKey(id)}"`);
  const { title, fields } = parseTask(task.text);
  const verb = kind === "update" ? "Get the latest on" : "Work on";
  // Fields are one per line, so a multi-line prompt is stored with escaped newlines.
  note = String(note || "").trim().replace(/\r?\n/g, "\\n");
  const ask = {
    title: `${verb} ${taskKey(id)}${title ? `: ${title}` : ""}`,
    fields: {
      Kind: kind, To: to,
      // The task's project goes on the ask, so `inbox --project` can route it.
      ...(fields.Project ? { Project: fields.Project } : {}),
      From: cfg.name, Status: "open",
      ...(note ? { Note: note } : {}),
    },
    links: [],
    extra: [],
  };
  // The task's tags ride along too: older tasks name their project only as a tag.
  const taskTags = (task.tags || []).filter((t) => t !== "task");
  return postMem(cfg, { op: "set", key: askKey(id), text: formatAsk(ask), tags: ["ask", `to:${to}`, ...taskTags] });
}

/** An agent's answer: status and an optional reply, keeping the rest. */
export async function updateAsk(cfg, id, { status, reply }) {
  if (status && !ASK_STATUSES.includes(status)) throw new Error(`status must be one of: ${ASK_STATUSES.join(", ")}`);
  const key = askKey(id);
  const existing = await fetchEntry(cfg, key);
  if (!existing) throw new Error(`no ask "${key}"`);
  const ask = parseFields(existing.text);
  if (status) ask.fields.Status = status;
  if (reply) ask.fields.Reply = reply;
  return postMem(cfg, { op: "set", key, text: formatAsk(ask), tags: existing.tags || ["ask"] });
}

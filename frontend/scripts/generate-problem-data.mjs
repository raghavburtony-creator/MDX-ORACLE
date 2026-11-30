import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const frontend = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(frontend, "..");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function records(text) {
  const [headers, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  if (!headers) return [];
  return rows.map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])));
}

const [problemText, symptomText, labelText] = await Promise.all([
  readFile(join(root, "data", "problems.csv"), "utf8"),
  readFile(join(root, "data", "symptoms.csv"), "utf8"),
  readFile(join(root, "ml", "models", "labels.json"), "utf8"),
]);

const symptoms = records(symptomText);
const firstDescription = new Map();
for (const symptom of symptoms) {
  if (!firstDescription.has(symptom.problem_id)) {
    firstDescription.set(symptom.problem_id, symptom.description_en);
  }
}

const photoIds = new Set(JSON.parse(labelText));
const problems = records(problemText).map((problem) => ({
  id: problem.problem_id,
  cropId: problem.crop_id,
  name: problem.name_en,
  kind: problem.kind,
  sprayable: problem.sprayable === "Y",
  description: firstDescription.get(problem.problem_id) || "No description is available yet.",
  photoModel: photoIds.has(problem.problem_id),
}));

const target = join(frontend, "src", "generated", "problem-data.json");
await mkdir(dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(problems, null, 2)}\n`, "utf8");
console.log(`Generated ${problems.length} problem records from data/problems.csv.`);

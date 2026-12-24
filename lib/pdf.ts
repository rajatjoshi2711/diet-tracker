import path from "node:path";
import PDFDocument from "pdfkit";
import { FAMILY, familyLabel } from "../data/family.ts";
import type { Meal } from "./db.ts";
import { dateLabel, dayName, itemsLabel, MEALS, timeLabel, toMarathiDigits } from "./meals.ts";

const YELLOW = "#FFF200";
const ORANGE = "#E77D22";
const BLACK = "#000000";
const MUTED = "#5C5850";
const LINE = "#D9D5CC";

const MARGIN = 28;
const FOOTER = 16;
// Exports shorter than this have room to spare, so their text is larger.
const LARGE_TEXT_UNDER_DAYS = 10;
const LARGE_SCALE = 1.35;

type Weight = "regular" | "bold";

const fontFile = (family: string, file: string) =>
  path.join(process.cwd(), "node_modules/@expo-google-fonts", family, file);

type Row = { date: string; name: string; meals: Meal[] };

/** One row per day and person, by date and then in family list order. */
function toRows(meals: (Meal & { name: string })[]): Row[] {
  const rows = new Map<string, Row>();
  for (const meal of meals) {
    const key = `${meal.date}|${meal.name}`;
    const row = rows.get(key) ?? { date: meal.date, name: meal.name, meals: [] };
    row.meals.push(meal);
    rows.set(key, row);
  }
  const rank = (name: string) => FAMILY.findIndex((p) => p.key === name);
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date) || rank(a.name) - rank(b.name));
}

/** `title` heads the first page. `family` adds a name column for several people. */
export async function mealsPdf(
  { title, family, from, to, meals }: {
    title: string; family: boolean; from: string; to: string; meals: (Meal & { name: string })[];
  },
): Promise<Buffer> {
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  const large = days < LARGE_TEXT_UNDER_DAYS;
  const scale = large ? LARGE_SCALE : 1;
  const BODY = 9 * scale;
  const SMALL = 8 * scale;
  const HEAD = 9.5 * scale;
  const LEADING = 12.5 * scale;
  const PAD = 5 * scale;
  const ROW_PAD = 3.5 * scale;
  const headHeight = 22 * scale;

  const regular = fontFile("poppins", "400Regular/Poppins_400Regular.ttf");
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    bufferPages: true,
    font: regular,
    info: { Title: `Diet Tracker ${from} ${to}`, Author: "Diet Tracker" },
  });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.registerFont("regular", regular);
  doc.registerFont("bold", fontFile("poppins", "600SemiBold/Poppins_600SemiBold.ttf"));
  // Poppins draws Marathi digits in Latin shapes, so Mukta supplies the digits.
  doc.registerFont("regular-digits", fontFile("mukta", "400Regular/Mukta_400Regular.ttf"));
  doc.registerFont("bold-digits", fontFile("mukta", "600SemiBold/Mukta_600SemiBold.ttf"));

  const runs = (text: string) => text.match(/[०-९]+|[^०-९]+/g) ?? [];
  const pick = (run: string, weight: Weight, size: number) =>
    doc.font(/[०-९]/.test(run) ? `${weight}-digits` : weight).fontSize(size);
  const width = (text: string, weight: Weight, size: number) =>
    runs(text).reduce((sum, r) => sum + pick(r, weight, size).widthOfString(r), 0);
  /** Draws one line with `y` as its baseline, so both fonts sit level. */
  const draw = (text: string, x: number, y: number, weight: Weight, size: number, color: string) => {
    for (const r of runs(text)) {
      pick(r, weight, size).fillColor(color).text(r, x, y, { lineBreak: false, baseline: "alphabetic" });
      x += doc.widthOfString(r);
    }
  };
  const drawRight = (text: string, right: number, y: number, weight: Weight, size: number, color: string) =>
    draw(text, right - width(text, weight, size), y, weight, size, color);

  // The same foods repeat for months, so each word is measured once.
  const measured = new Map<string, number>();
  const wordWidth = (word: string) => {
    let w = measured.get(word);
    if (w === undefined) measured.set(word, (w = width(word, "regular", BODY)));
    return w;
  };

  const wrap = (text: string, max: number): string[] => {
    const lines: string[] = [];
    let line = "";
    let used = 0;
    for (let word of text.split(" ")) {
      if (line && used + wordWidth(" ") + wordWidth(word) <= max) {
        line += ` ${word}`;
        used += wordWidth(" ") + wordWidth(word);
        continue;
      }
      if (line) lines.push(line);
      // A single name wider than the column is cut between whole characters.
      while (wordWidth(word) > max) {
        const letters = [...new Intl.Segmenter("mr", { granularity: "grapheme" }).segment(word)].map((s) => s.segment);
        let n = letters.length - 1;
        while (n > 1 && width(letters.slice(0, n).join(""), "regular", BODY) > max) n--;
        lines.push(letters.slice(0, n).join(""));
        word = letters.slice(n).join("");
      }
      line = word;
      used = wordWidth(word);
    }
    if (line) lines.push(line);
    return lines;
  };

  const pageWidth = doc.page.width;
  const bottom = doc.page.height - MARGIN - FOOTER;
  const inner = pageWidth - MARGIN * 2;
  const dateWidth = 76 * scale;
  const nameX = MARGIN + dateWidth;
  const nameWidth = family ? 50 * scale : 0;
  const mealWidth = (inner - dateWidth - nameWidth) / 3;
  const columnX = (i: number) => nameX + nameWidth + i * mealWidth;
  let y = 0;

  const tableHead = () => {
    doc.rect(MARGIN, y, inner, headHeight).fill(YELLOW);
    draw("तारीख", MARGIN + PAD, y + 15 * scale, "bold", HEAD, BLACK);
    if (family) draw("नाव", nameX + PAD, y + 15 * scale, "bold", HEAD, BLACK);
    MEALS.forEach((m, i) => draw(m.label, columnX(i) + PAD, y + 15 * scale, "bold", HEAD, BLACK));
    y += headHeight;
  };

  // First page banner
  doc.rect(0, 0, pageWidth, 64).fill(BLACK);
  doc.rect(0, 64, pageWidth, 3).fill(ORANGE);
  doc.circle(MARGIN + 17, 32, 17).fill(YELLOW);
  doc.circle(MARGIN + 17, 32, 9.5).fill(ORANGE);
  draw("Diet Tracker", MARGIN + 46, 30, "bold", 19, YELLOW);
  draw("जेवणाची नोंद", MARGIN + 46, 48, "regular", large ? 12 : 10.5, "#FFFFFF");
  drawRight(title, pageWidth - MARGIN, 30, "bold", 14, "#FFFFFF");
  drawRight(`${dateLabel(from, true)} ते ${dateLabel(to, true)}`, pageWidth - MARGIN, 48, "regular", large ? 12 : 10, "#FFFFFF");
  y = 78;
  tableHead();

  const nextPage = () => {
    doc.addPage();
    doc.rect(0, 0, pageWidth, 8).fill(BLACK);
    doc.rect(0, 8, pageWidth, 2).fill(ORANGE);
    y = 20;
    tableHead();
  };
  const top = 20 + headHeight;
  const heightOf = (lines: number) => lines * LEADING + ROW_PAD * 2;

  const manyYears = from.slice(0, 4) !== to.slice(0, 4);
  const rows = toRows(meals).map((row) => {
    const cells = MEALS.map(({ type }) => {
      const meal = row.meals.find((m) => m.type === type);
      return meal && { time: timeLabel(meal.time), lines: wrap(itemsLabel(meal.items, meal.quantities), mealWidth - PAD * 2) };
    });
    return { ...row, cells, total: Math.max(2, ...cells.map((c) => (c ? c.lines.length + 1 : 1))) };
  });

  rows.forEach(({ date, name, cells, total }, index) => {
    const firstOfDay = rows[index - 1]?.date !== date;
    const lastOfDay = rows[index + 1]?.date !== date;
    let done = 0;
    while (done < total) {
      const room = Math.floor((bottom - y - ROW_PAD * 2) / LEADING);
      // Very long meals continue on the next page instead of running off this one.
      if (room < Math.min(total - done, 20)) {
        nextPage();
        continue;
      }
      const count = Math.min(total - done, room);
      const base = (i: number) => y + ROW_PAD + BODY + i * LEADING;
      // The date is repeated when a day carries on to a new page.
      if ((firstOfDay && done === 0) || y === top) {
        draw(dateLabel(date), MARGIN + PAD, base(0), "bold", BODY, BLACK);
        draw(manyYears ? `${dayName(date)}, ${toMarathiDigits(date.slice(0, 4))}` : dayName(date), MARGIN + PAD, base(1), "regular", SMALL, MUTED);
      }
      if (family && done === 0) draw(familyLabel(name) ?? name, nameX + PAD, base(0), "bold", BODY, BLACK);
      cells.forEach((cell, c) => {
        const all = cell ? [cell.time, ...cell.lines] : ["-"];
        all.slice(done, done + count).forEach((line, i) => {
          const isTime = Boolean(cell) && done + i === 0;
          draw(line, columnX(c) + PAD, base(i), isTime ? "bold" : "regular", isTime ? SMALL : BODY, cell && !isTime ? BLACK : MUTED);
        });
      });
      done += count;
      y += heightOf(count);
      // Lines between people start after the date, so each day reads as one block.
      const dayEnds = lastOfDay && done === total;
      doc.moveTo(dayEnds ? MARGIN : nameX, y).lineTo(MARGIN + inner, y)
        .lineWidth(family && dayEnds ? 1 : 0.6).strokeColor(family && dayEnds ? MUTED : LINE).stroke();
    }
  });

  // Footers need the final page count, so they go on last.
  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    const line = doc.page.height - MARGIN;
    draw("Diet Tracker", MARGIN, line, "bold", SMALL, BLACK);
    drawRight(toMarathiDigits(`पान ${i + 1} / ${count}`), pageWidth - MARGIN, line, "regular", SMALL, MUTED);
  }
  doc.end();
  return finished;
}

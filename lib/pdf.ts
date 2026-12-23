import path from "node:path";
import PDFDocument from "pdfkit";
import { familyLabel } from "../data/family.ts";
import type { Meal } from "./db.ts";
import { dateLabel, dayName, MEALS, timeLabel, toMarathiDigits } from "./meals.ts";

const YELLOW = "#FFF200";
const ORANGE = "#E77D22";
const BLACK = "#000000";
const MUTED = "#5C5850";
const LINE = "#D9D5CC";

const MARGIN = 28;
const FOOTER = 16;
const BODY = 9;
const LEADING = 12.5;
const PAD = 5;
const ROW_PAD = 3.5;

type Weight = "regular" | "bold";

const fontFile = (family: string, file: string) =>
  path.join(process.cwd(), "node_modules/@expo-google-fonts", family, file);

export async function mealsPdf(userName: string, from: string, to: string, meals: Meal[]): Promise<Buffer> {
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
  const dateWidth = 76;
  const mealWidth = (inner - dateWidth) / 3;
  const columnX = (i: number) => MARGIN + dateWidth + i * mealWidth;
  let y = 0;

  const tableHead = () => {
    doc.rect(MARGIN, y, inner, 22).fill(YELLOW);
    draw("तारीख", MARGIN + PAD, y + 15, "bold", 9.5, BLACK);
    MEALS.forEach((m, i) => draw(m.label, columnX(i) + PAD, y + 15, "bold", 9.5, BLACK));
    y += 22;
  };

  // First page banner
  doc.rect(0, 0, pageWidth, 64).fill(BLACK);
  doc.rect(0, 64, pageWidth, 3).fill(ORANGE);
  doc.circle(MARGIN + 17, 32, 17).fill(YELLOW);
  doc.circle(MARGIN + 17, 32, 9.5).fill(ORANGE);
  draw("Diet Tracker", MARGIN + 46, 30, "bold", 19, YELLOW);
  draw("जेवणाची नोंद", MARGIN + 46, 48, "regular", 10.5, "#FFFFFF");
  drawRight(familyLabel(userName) ?? userName, pageWidth - MARGIN, 30, "bold", 14, "#FFFFFF");
  drawRight(`${dateLabel(from, true)} ते ${dateLabel(to, true)}`, pageWidth - MARGIN, 48, "regular", 10, "#FFFFFF");
  y = 78;
  tableHead();

  // One row per day, one column per meal
  const manyYears = from.slice(0, 4) !== to.slice(0, 4);
  const days = new Map<string, Meal[]>();
  for (const meal of meals) days.set(meal.date, [...(days.get(meal.date) ?? []), meal]);

  for (const [date, dayMeals] of days) {
    const cells = MEALS.map(({ type }) => {
      const meal = dayMeals.find((m) => m.type === type);
      return meal && { time: timeLabel(meal.time), lines: wrap(meal.items.join(", "), mealWidth - PAD * 2) };
    });
    // Very long meals continue on the next page instead of running off this one.
    const total = Math.max(2, ...cells.map((c) => (c ? c.lines.length + 1 : 1)));
    let done = 0;
    while (done < total) {
      const room = Math.floor((bottom - y - ROW_PAD * 2) / LEADING);
      if (room < Math.min(total - done, 20)) {
        doc.addPage();
        doc.rect(0, 0, pageWidth, 8).fill(BLACK);
        doc.rect(0, 8, pageWidth, 2).fill(ORANGE);
        y = 20;
        tableHead();
        continue;
      }
      const count = Math.min(total - done, room);
      const base = (i: number) => y + ROW_PAD + 9 + i * LEADING;
      if (done === 0) {
        draw(dateLabel(date), MARGIN + PAD, base(0), "bold", BODY, BLACK);
        draw(manyYears ? `${dayName(date)}, ${toMarathiDigits(date.slice(0, 4))}` : dayName(date), MARGIN + PAD, base(1), "regular", 8, MUTED);
      }
      cells.forEach((cell, c) => {
        const all = cell ? [cell.time, ...cell.lines] : ["-"];
        all.slice(done, done + count).forEach((line, i) => {
          const isTime = Boolean(cell) && done + i === 0;
          draw(line, columnX(c) + PAD, base(i), isTime ? "bold" : "regular", isTime ? 8 : BODY, cell && !isTime ? BLACK : MUTED);
        });
      });
      done += count;
      y += count * LEADING + ROW_PAD * 2;
      doc.moveTo(MARGIN, y).lineTo(MARGIN + inner, y).lineWidth(0.6).strokeColor(LINE).stroke();
    }
  }

  // Footers need the final page count, so they go on last.
  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    const line = doc.page.height - MARGIN;
    draw("Diet Tracker", MARGIN, line, "bold", 8, BLACK);
    drawRight(toMarathiDigits(`पान ${i + 1} / ${count}`), pageWidth - MARGIN, line, "regular", 8, MUTED);
  }
  doc.end();
  return finished;
}

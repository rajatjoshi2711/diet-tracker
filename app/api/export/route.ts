import writeExcelFile from "write-excel-file/node";
import { listMeals } from "@/lib/db";
import { dateLabel, dayName, isDate, mealLabel, timeLabel } from "@/lib/meals";
import { currentUser } from "@/lib/session";

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return fail("कृपया पुन्हा पिन टाका.", 401);

  const params = new URL(request.url).searchParams;
  const from = params.get("from");
  const to = params.get("to");
  if (!isDate(from) || !isDate(to)) return fail("कृपया योग्य तारखा निवडा.", 400);
  if (from > to) return fail("सुरुवातीची तारीख शेवटच्या तारखेच्या आधीची असावी.", 400);

  const meals = await listMeals(user.id, from, to);
  if (meals.length === 0) return fail("या तारखांमध्ये एकही जेवण नोंदवलेले नाही.", 404);

  const header = ["तारीख", "वार", "जेवण", "वेळ", "पदार्थ"].map((value) => ({
    value,
    fontWeight: "bold" as const,
    backgroundColor: "#FFF200",
  }));
  const rows = meals.map((m) =>
    [dateLabel(m.date, true), dayName(m.date), mealLabel(m.type), timeLabel(m.time), m.items.join(", ")].map(
      (value) => ({ value, type: String, wrap: true, alignVertical: "top" as const }),
    ),
  );
  const file = await writeExcelFile([header, ...rows], {
    sheet: "जेवण",
    columns: [{ width: 20 }, { width: 12 }, { width: 18 }, { width: 18 }, { width: 60 }],
    stickyRowsCount: 1,
  }).toBuffer();

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="diet-tracker_${from}_${to}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

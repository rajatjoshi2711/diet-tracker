import { listMeals } from "@/lib/db";
import { isDate } from "@/lib/meals";
import { mealsPdf } from "@/lib/pdf";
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

  const file = await mealsPdf(user.name, from, to, meals);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="diet-tracker_${from}_${to}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

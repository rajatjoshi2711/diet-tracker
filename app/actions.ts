"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addUser, findUser, insertMeal } from "@/lib/db";
import { isDate, isMealType, istNow, isUnlocked, MAX_ITEM_LENGTH, MAX_ITEMS, parseItems, toMarathiDigits } from "@/lib/meals";
import { clearUser, currentUser, isLoggedIn, logIn, setUser } from "@/lib/session";

export type Result = { error: string } | null;

export async function submitPin(_: Result, form: FormData): Promise<Result> {
  if (!(await logIn(String(form.get("pin") ?? "")))) return { error: "पिन चुकीचा आहे. पुन्हा प्रयत्न करा." };
  revalidatePath("/");
  return null;
}

export async function chooseUser(id: number): Promise<void> {
  if (!(await isLoggedIn()) || !Number.isInteger(id) || !(await findUser(id))) return;
  await setUser(id);
  revalidatePath("/");
}

export async function createUser(_: Result, form: FormData): Promise<Result> {
  if (!(await isLoggedIn())) return { error: "कृपया पुन्हा पिन टाका." };
  const name = String(form.get("name") ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (!name) return { error: "कृपया नाव लिहा." };
  if (name.length > 40) return { error: "कृपया लहान नाव लिहा." };
  await setUser((await addUser(name, istNow().date)).id);
  revalidatePath("/");
  return null;
}

export async function switchUser(): Promise<void> {
  await clearUser();
  redirect("/");
}

export async function saveMeal(input: { date: string; type: string; time: string; text: string }): Promise<Result> {
  const user = await currentUser();
  if (!user) return { error: "कृपया पान रिफ्रेश करून पुन्हा पिन टाका." };

  const { date, type, time, text } = input;
  if (!isDate(date) || !isMealType(type) || date < user.joinedOn || !isUnlocked({ date, type }, istNow())) {
    return { error: "हे जेवण आत्ता नोंदवता येणार नाही." };
  }
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "कृपया वेळ निवडा." };

  const items = parseItems(String(text));
  if (items.length === 0) return { error: "कृपया किमान एक पदार्थ लिहा." };
  if (items.length > MAX_ITEMS) return { error: `जास्तीत जास्त ${toMarathiDigits(MAX_ITEMS)} पदार्थ लिहा.` };
  if (items.some((i) => i.length > MAX_ITEM_LENGTH)) {
    return { error: "एका पदार्थाचे नाव खूप मोठे आहे. पदार्थांमध्ये स्वल्पविराम द्या." };
  }

  const saved = await insertMeal(user.id, { date, type, time, items });
  revalidatePath("/");
  return saved ? null : { error: "हे जेवण आधीच नोंदवले आहे." };
}

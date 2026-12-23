"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { familyLabel } from "@/data/family";
import { findOrAddUser, insertMeal } from "@/lib/db";
import { isDate, isMealType, istNow, isUnlocked, MAX_ITEM_LENGTH, MAX_ITEMS, parseItems, toMarathiDigits } from "@/lib/meals";
import { currentUser, isLoggedIn, logIn, logOut, renewSession, setUser } from "@/lib/session";

export type Result = { error: string } | null;

export async function submitPin(_: Result, form: FormData): Promise<Result> {
  if (!(await logIn(String(form.get("pin") ?? "")))) return { error: "पिन चुकीचा आहे. पुन्हा प्रयत्न करा." };
  revalidatePath("/");
  return null;
}

export async function chooseUser(name: string): Promise<void> {
  if (!(await isLoggedIn()) || !familyLabel(name)) return;
  await setUser((await findOrAddUser(name, istNow().date)).id);
  revalidatePath("/");
}

export async function logOutUser(): Promise<void> {
  await logOut();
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

  await renewSession(user.id);
  const saved = await insertMeal(user.id, { date, type, time, items });
  revalidatePath("/");
  return saved ? null : { error: "हे जेवण आधीच नोंदवले आहे." };
}

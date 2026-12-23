"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { familyLabel } from "@/data/family";
import { changeMeal, findOrAddUser, insertMeal, removeMeal, type Meal } from "@/lib/db";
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

type MealInput = { date: string; type: string; time: string; text: string };

const SIGN_IN_AGAIN = { error: "कृपया पान रिफ्रेश करून पुन्हा पिन टाका." };
const NOT_FOUND = { error: "ही नोंद सापडली नाही. कृपया पान रिफ्रेश करा." };

function readMeal({ date, type, time, text }: MealInput, joinedOn: string): Meal | { error: string } {
  if (!isDate(date) || !isMealType(type) || date < joinedOn || !isUnlocked({ date, type }, istNow())) {
    return { error: "हे जेवण आत्ता नोंदवता येणार नाही." };
  }
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "कृपया वेळ निवडा." };

  const items = parseItems(String(text));
  if (items.length === 0) return { error: "कृपया किमान एक पदार्थ लिहा." };
  if (items.length > MAX_ITEMS) return { error: `जास्तीत जास्त ${toMarathiDigits(MAX_ITEMS)} पदार्थ लिहा.` };
  if (items.some((i) => i.length > MAX_ITEM_LENGTH)) {
    return { error: "एका पदार्थाचे नाव खूप मोठे आहे. पदार्थांमध्ये स्वल्पविराम द्या." };
  }
  return { date, type, time, items };
}

export async function saveMeal(input: MealInput): Promise<Result> {
  const user = await currentUser();
  if (!user) return SIGN_IN_AGAIN;
  const meal = readMeal(input, user.joinedOn);
  if ("error" in meal) return meal;

  await renewSession(user.id);
  const saved = await insertMeal(user.id, meal);
  revalidatePath("/", "layout");
  return saved ? null : { error: "हे जेवण आधीच नोंदवले आहे." };
}

export async function updateMeal(input: MealInput): Promise<Result> {
  const user = await currentUser();
  if (!user) return SIGN_IN_AGAIN;
  const meal = readMeal(input, user.joinedOn);
  if ("error" in meal) return meal;

  const changed = await changeMeal(user.id, meal);
  revalidatePath("/", "layout");
  return changed ? null : NOT_FOUND;
}

export async function deleteMeal({ date, type }: { date: string; type: string }): Promise<Result> {
  const user = await currentUser();
  if (!user) return SIGN_IN_AGAIN;
  if (!isDate(date) || !isMealType(type)) return NOT_FOUND;

  const removed = await removeMeal(user.id, date, type);
  revalidatePath("/", "layout");
  return removed ? null : NOT_FOUND;
}

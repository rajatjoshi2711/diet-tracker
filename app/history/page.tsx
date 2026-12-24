import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/app/header";
import { SavedMeal } from "@/app/saved-meal";
import { listItems, listLastQuantities, listMeals } from "@/lib/db";
import { addDays, istNow, mealLabel, relativeDateLabel, slotKey } from "@/lib/meals";
import { currentUser } from "@/lib/session";

const STEP = 30;

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/");

  const asked = Number((await searchParams).days);
  const days = Number.isInteger(asked) && asked > STEP && asked <= 36500 ? asked : STEP;
  const today = istNow().date;
  const from = addDays(today, 1 - days);
  const [items, meals, lastQuantities] = await Promise.all([
    listItems(), listMeals(user.id, from, today), listLastQuantities(user.id),
  ]);

  return (
    <>
      <Header userName={user.name} page="history" />
      <main className="page narrow">
        <h1>नोंदवलेली जेवणे</h1>
        {meals.length === 0 && <p className="day">{from > user.joinedOn ? "गेल्या काही दिवसांत एकही नोंद नाही." : "अजून एकही जेवण नोंदवलेले नाही."}</p>}
        {meals.reverse().map((meal) => (
          <section key={slotKey(meal)} className="card saved">
            <h2>{mealLabel(meal.type)}</h2>
            <p className="day">{relativeDateLabel(meal.date, today)}</p>
            <SavedMeal meal={meal} suggestions={items[meal.type]} lastQuantities={lastQuantities} />
          </section>
        ))}
        {from > user.joinedOn && (
          <Link className="older" href={`/history?days=${days + STEP}`} scroll={false}>आणखी जुन्या नोंदी दाखवा</Link>
        )}
      </main>
    </>
  );
}

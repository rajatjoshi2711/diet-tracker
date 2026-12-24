import { Header } from "@/app/header";
import { MealList, type Card } from "@/app/meal-list";
import { NameScreen, PinScreen } from "@/app/welcome";
import { listItems, listLastQuantities, listMeals, listSharedMeals } from "@/lib/db";
import { activeSlot, istNow, slotKey, unlockedSlots } from "@/lib/meals";
import { currentUser, isLoggedIn } from "@/lib/session";

export default async function Home() {
  if (!(await isLoggedIn())) return <PinScreen />;
  const user = await currentUser();
  if (!user) return <NameScreen />;

  const now = istNow();
  const [items, meals, shared, lastQuantities] = await Promise.all([
    listItems(),
    listMeals(user.id, user.joinedOn, now.date),
    listSharedMeals(user.id, user.joinedOn, now.date),
    listLastQuantities(user.id),
  ]);
  const logged = new Map(meals.map((m) => [slotKey(m), m]));
  const activeKey = slotKey(activeSlot(now));

  // Latest first, so the active meal leads and every missed meal follows.
  const cards: Card[] = unlockedSlots(now, user.joinedOn)
    .map((slot) => {
      const key = slotKey(slot);
      return { slot, active: key === activeKey, meal: logged.get(key), shared: shared.get(key) ?? [] };
    })
    .filter((c) => c.active || !c.meal);

  return (
    <>
      <Header userName={user.name} page="home" />
      <main className="page">
        <MealList key={user.id} cards={cards} items={items} lastQuantities={lastQuantities} now={now} />
      </main>
    </>
  );
}

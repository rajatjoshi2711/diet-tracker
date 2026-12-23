import { Header } from "@/app/header";
import { MealList, type Card } from "@/app/meal-list";
import { NameScreen, PinScreen } from "@/app/welcome";
import { listItems, listMeals, listUsers } from "@/lib/db";
import { activeSlot, istNow, slotKey, unlockedSlots } from "@/lib/meals";
import { currentUser, isLoggedIn } from "@/lib/session";

export default async function Home() {
  if (!(await isLoggedIn())) return <PinScreen />;
  const user = await currentUser();
  if (!user) return <NameScreen users={await listUsers()} />;

  const now = istNow();
  const [items, meals] = await Promise.all([listItems(), listMeals(user.id, user.joinedOn, now.date)]);
  const logged = new Map(meals.map((m) => [slotKey(m), m]));
  const activeKey = slotKey(activeSlot(now));

  // Latest first, so the active meal leads and every missed meal follows.
  const cards: Card[] = unlockedSlots(now, user.joinedOn)
    .map((slot) => ({ slot, active: slotKey(slot) === activeKey, meal: logged.get(slotKey(slot)) }))
    .filter((c) => c.active || !c.meal);

  return (
    <>
      <Header userName={user.name} page="home" />
      <main className="page">
        <MealList key={user.id} cards={cards} items={items} now={now} />
      </main>
    </>
  );
}

// src/components/Shop.jsx: the tea shop's numbers, and what there is to buy for it.
import { UPGRADES, amount, chestText, shopText } from "../../shared/format.js";
import { Coins } from "./Coins.jsx";

const counted = (n, one, many) => `${amount(n)} ${n === 1 ? one : many}`;

export function Shop({ summary: s, busy, onFill, onBuy, onServe }) {
  const { shop } = s;
  const offers = Object.entries(shop.next).filter(([, next]) => next !== null);
  return (
    <section aria-labelledby="shop-title">
      <div className="shop-head">
        <h2 id="shop-title">Your tea shop</h2>
        <Coins amount={s.coins} />
      </div>
      <p>{shopText(s)}</p>
      <button
        type="button" className={shop.leavesLeft < shop.chestHolds / 2 ? "fill primary" : "fill quiet"}
        disabled={busy || shop.refusal !== null} onClick={onFill}
      >
        Fill the tea chest<small>{chestText(shop)}</small>
      </button>
      <p className="hint">
        {counted(shop.tables, "table", "tables")}, {counted(shop.cups, "cup", "cups")}, and a tea chest for {shop.chestHolds} guests.
        Every guest pays {shop.pays} coins. {amount(shop.guests)} served so far.
      </p>
      {offers.length > 0 ? (
        <ul className="offers">
          {offers.map(([what, next]) => (
            <li key={what}>
              <span><b>{UPGRADES[what].name}</b> {UPGRADES[what].brings(next)}{next.refusal === "NO_ROOM_FOR_CUPS" && ", once there's another table"}</span>
              <button
                type="button" disabled={busy || next.refusal !== null} onClick={() => onBuy(what, next.step)}
                aria-label={`Buy ${UPGRADES[what].name.toLowerCase()} for ${amount(next.price)} coins`}
              >
                <Coins amount={next.price} />
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="hint">It can&apos;t get any better than this.</p>}
      <p className="serve-yourself">
        <span>The neighbors would like some tea, and you can pour it yourself. A good round counts as training.</span>
        <button type="button" className="quiet" onClick={onServe}>Serve tea</button>
      </p>
    </section>
  );
}

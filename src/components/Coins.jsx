import { amount as written } from "../../shared/format.js";
import icons from "../scene/pixel/tea/icons.png";

/** A number of coins, with the coin from the tea room in front. */
export const Coins = ({ amount }) => (
  <span className="coins"><i style={{ backgroundImage: `url(${icons})` }} aria-hidden="true" /><b>{written(amount)}</b><span className="unseen"> coins</span></span>
);

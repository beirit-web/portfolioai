/* Snow and Christmas decoration on the home page of the language services site. The button is part of the page;
   the choice is not stored, because the site uses no browser storage. */
import { decorate, isSnowSeason, startSnow } from "../site/snow/flakes";

const button = document.querySelector<HTMLButtonElement>(".snow-toggle");
if (button && isSnowSeason() && typeof button.animate === "function") {
  decorate(".header");
  button.hidden = false;
  startSnow(button);
}

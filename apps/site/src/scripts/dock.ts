// The home page's dock: the picture behind the page follows the mode pointed at.
import { followPicture } from "./picture";

const dock = document.querySelector<HTMLElement>("[data-dock]");
const art = document.querySelector<HTMLElement>("[data-art]");
if (dock && art) followPicture(dock, art);

// Fate/Grand Librorum (site/librorum/): every address of it goes past the sign-in check in server/librorum.js.
import {librorum} from "../../server/librorum.js";
export const onRequest = (ctx) => librorum(ctx);

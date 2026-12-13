import { route } from "./service";
export default {
  fetch(req:Request,env:{DB:D1Database;ASSETS:Fetcher},ctx:ExecutionContext) {
    const { pathname } = new URL(req.url);
    if (pathname.startsWith("/api/") || pathname.startsWith("/r/")) return route(req,env.DB,p=>ctx.waitUntil(p));
    return env.ASSETS.fetch(req);
  }
};

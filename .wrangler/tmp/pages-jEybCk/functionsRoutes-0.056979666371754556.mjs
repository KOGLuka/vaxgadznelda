import { onRequest as __api___path___ts_onRequest } from "/home/luka/Desktop/v3.1/ერთიანი-საგამოცდო-პლატფორმა (1)/functions/api/[[path]].ts"

export const routes = [
    {
      routePath: "/api/:path*",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api___path___ts_onRequest],
    },
  ]
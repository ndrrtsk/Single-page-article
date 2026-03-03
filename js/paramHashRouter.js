/*
 * Created by Stefan Korecko, 2020
 */


export default class ParamHashRouter {
  constructor(routes,inithash) {
    this.routes = routes;

    window.addEventListener("hashchange", event => this.doRouting(event));

    window.location.hash=inithash;
    this.doRouting(inithash);
  }


    doRouting() {
        let hash = window.location.hash;
        if (hash) {
            hash = hash[0] === '#' ? hash.substr(1) : hash;

            // Відділяємо параметри після ?
            const [routePart, queryString] = hash.split("?");
            let hashParts = routePart.split("/");

            const matchingRoute = this.routes.find(route => route.hash === hashParts[0]);

            if (matchingRoute) {
                hashParts.shift();
                // Передаємо queryString як останній аргумент
                matchingRoute.getTemplate(matchingRoute.target, ...hashParts, queryString);
            }
        }
    }


}
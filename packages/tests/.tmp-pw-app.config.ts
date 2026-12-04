import base from "./playwright.config";
const target = process.env.APP_PORT ?? "";
const servers = (Array.isArray(base.webServer) ? base.webServer : base.webServer ? [base.webServer] : []).filter(
  server => typeof server === "object" && JSON.stringify(server).includes(target)
);
export default { ...base, webServer: servers };

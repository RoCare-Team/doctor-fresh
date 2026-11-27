
process.env.NODE_ENV = "production";

const next = require("next");
const http = require("http");

const port = Number(process.env.PORT) || 3000;
const hostname = "0.0.0.0";

const app = next({
  dev: false,
  hostname,
  port,
});

const handle = app.getRequestHandler();

app.prepare().then(() => {
  http.createServer((req, res) => {
    handle(req, res);
  }).listen(port, hostname, () => {
    console.log(`Doctor Fresh running on port ${port}`);
  });
}).catch((error) => {
  console.error(error);
  process.exit(1);
});

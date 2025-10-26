import http from "http";
import fs from "fs";
import path from "path";
import readline from "readline";
import { Command } from "commander";
import { XMLBuilder } from "fast-xml-parser";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- Параметри командного рядка ---
const program = new Command();
program
  .requiredOption("-i, --input <path>", "Input JSON file")
  .requiredOption("-h, --host <host>", "Server host")
  .requiredOption("-p, --port <port>", "Server port");
program.parse(process.argv);
const options = program.opts();

// --- Основна логіка ---
function handleRequest(req, res) {
  const url = new URL(req.url, `http://${options.host}:${options.port}`);
  const showDate = url.searchParams.get("date") === "true";
  const airtimeMin = parseFloat(url.searchParams.get("airtime_min")) || 0;

  const filePath = path.isAbsolute(options.input)
    ? options.input
    : path.join(__dirname, options.input);

  const rl = readline.createInterface({
    input: fs.createReadStream(filePath),
    crlfDelay: Infinity,
  });

  const flights = [];

  rl.on("line", (line) => {
    try {
      const flight = JSON.parse(line.trim());
      if (flight.AIR_TIME > airtimeMin) {
        const item = {};
        if (showDate) item.date = flight.FL_DATE;
        item.air_time = flight.AIR_TIME;
        item.distance = flight.DISTANCE;
        flights.push(item);
      }
    } catch {
      // ігноруємо пошкоджені або порожні рядки
    }
  });

  rl.on("close", () => {
    const builder = new XMLBuilder({});
    const xml = builder.build({ flights: { flight: flights } });

    // Додаємо переноси рядків для зручного перегляду
    const prettyXml = xml.replace(/></g, ">\n<");

    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
    res.end(prettyXml);

    console.log(`Відповідь сформована (${flights.length} записів)`);
  });

  rl.on("error", (err) => {
    console.error("Помилка читання файлу:", err.message);
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Internal Server Error");
  });
}

// --- Запуск сервера ---
const server = http.createServer(handleRequest);
server.listen(options.port, options.host, () => {
  console.log(`Сервер запущено на http://${options.host}:${options.port}/`);
});

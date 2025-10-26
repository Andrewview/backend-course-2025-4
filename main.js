// main.js
// ==========================================
// Лабораторна робота №4 (варіант 2 - flights-1m.json)
// Стабільна версія для Windows / OneDrive
// ==========================================

import http from 'http';
import fs from 'fs/promises';
import path from 'path';
import { Command } from 'commander';
import { XMLBuilder } from 'fast-xml-parser';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---- ПАРАМЕТРИ КОМАНДНОГО РЯДКА ----
const program = new Command();
program
  .requiredOption('-i, --input <path>', 'Input JSON file')
  .requiredOption('-h, --host <host>', 'Server host')
  .requiredOption('-p, --port <port>', 'Server port');
program.parse(process.argv);
const options = program.opts();

// ---- ЧИТАЄМО ФАЙЛ ОДИН РАЗ ПРИ СТАРТІ ----
let flightsData = [];

try {
  const filePath = path.isAbsolute(options.input)
    ? options.input
    : path.join(__dirname, options.input);

  const data = await fs.readFile(filePath, 'utf8');
  flightsData = JSON.parse(data);
  console.log(`✅ Дані зчитано (${flightsData.length} записів)`);
} catch (err) {
  console.error('❌ Cannot find input file');
  process.exit(1);
}

// ---- СТВОРЕННЯ СЕРВЕРА ----
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${options.host}:${options.port}`);
  const showDate = url.searchParams.get('date') === 'true';
  const airtimeMin = parseFloat(url.searchParams.get('airtime_min')) || 0;

  try {
    const filtered = flightsData.filter(f => f.AIR_TIME > airtimeMin);

    const result = filtered.map(flight => {
      const item = {};
      if (showDate) item.date = flight.FL_DATE;
      item.air_time = flight.AIR_TIME;
      item.distance = flight.DISTANCE;
      return item;
    });

    const builder = new XMLBuilder({});
    const xml = builder.build({ flights: { flight: result } });

    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(xml);

    console.log(`Запит оброблено: date=${showDate}, airtime_min=${airtimeMin}`);
  } catch (error) {
    console.error('❌ Помилка при формуванні відповіді:', error.message);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal Server Error');
  }
});

// ---- ЗАПУСК ----
server.listen(options.port, options.host, () => {
  console.log(`🚀 Сервер запущено на http://${options.host}:${options.port}/`);
});

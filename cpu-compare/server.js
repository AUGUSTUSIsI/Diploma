const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const Datastore = require('nedb-promises');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Create data dir
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

// ─── Три базы данных ──────────────────────────────────────────────────────────
const usersDb     = Datastore.create({ filename: path.join(DATA_DIR, 'users.db'),      autoload: true });
const globalCpuDb = Datastore.create({ filename: path.join(DATA_DIR, 'cpus_global.db'), autoload: true });
const userCpuDb   = Datastore.create({ filename: path.join(DATA_DIR, 'cpus_user.db'),   autoload: true });

// Индексы
usersDb.ensureIndex({ fieldName: 'username', unique: true });
usersDb.ensureIndex({ fieldName: 'id', unique: true });
globalCpuDb.ensureIndex({ fieldName: 'id', unique: true });
userCpuDb.ensureIndex({ fieldName: 'id', unique: true });
userCpuDb.ensureIndex({ fieldName: 'userId' });

// ─── Начальные данные глобального каталога ────────────────────────────────────
const INITIAL_CPUS = [
  {id:'g1', name:"Core i9-14900K",   brand:"Intel", cores:24,threads:32,base:3.2,boost:6.0,cache:36,tdp:125,single:2420,multi:41000,gaming:96, price:589,year:2023,socket:"LGA1700",node:10},
  {id:'g2', name:"Core i9-14900KF",  brand:"Intel", cores:24,threads:32,base:3.2,boost:6.0,cache:36,tdp:125,single:2410,multi:40500,gaming:95, price:529,year:2023,socket:"LGA1700",node:10},
  {id:'g3', name:"Core i7-14700K",   brand:"Intel", cores:20,threads:28,base:3.4,boost:5.6,cache:33,tdp:125,single:2210,multi:33000,gaming:91, price:409,year:2023,socket:"LGA1700",node:10},
  {id:'g4', name:"Core i5-14600K",   brand:"Intel", cores:14,threads:20,base:3.5,boost:5.3,cache:24,tdp:125,single:2100,multi:23000,gaming:88, price:319,year:2023,socket:"LGA1700",node:10},
  {id:'g5', name:"Core i5-13600K",   brand:"Intel", cores:14,threads:20,base:3.5,boost:5.1,cache:24,tdp:125,single:2050,multi:22000,gaming:86, price:289,year:2022,socket:"LGA1700",node:10},
  {id:'g6', name:"Core i3-14100",    brand:"Intel", cores:4, threads:8, base:3.5,boost:4.7,cache:12,tdp:60, single:1820,multi:7800, gaming:72, price:134,year:2024,socket:"LGA1700",node:10},
  {id:'g7', name:"Ryzen 9 9950X",    brand:"AMD",   cores:16,threads:32,base:4.3,boost:5.7,cache:64,tdp:170,single:2420,multi:44000,gaming:90, price:649,year:2024,socket:"AM5",    node:4},
  {id:'g8', name:"Ryzen 9 7950X",    brand:"AMD",   cores:16,threads:32,base:4.5,boost:5.7,cache:64,tdp:170,single:2050,multi:38000,gaming:88, price:549,year:2022,socket:"AM5",    node:5},
  {id:'g9', name:"Ryzen 9 7900X",    brand:"AMD",   cores:12,threads:24,base:4.7,boost:5.6,cache:64,tdp:170,single:2010,multi:27000,gaming:86, price:399,year:2022,socket:"AM5",    node:5},
  {id:'g10',name:"Ryzen 7 9700X",    brand:"AMD",   cores:8, threads:16,base:3.8,boost:5.5,cache:32,tdp:65, single:2320,multi:18000,gaming:89, price:359,year:2024,socket:"AM5",    node:4},
  {id:'g11',name:"Ryzen 7 7800X3D",  brand:"AMD",   cores:8, threads:16,base:4.5,boost:5.0,cache:96,tdp:120,single:1980,multi:15000,gaming:100,price:449,year:2023,socket:"AM5",    node:5},
  {id:'g12',name:"Ryzen 7 7700X",    brand:"AMD",   cores:8, threads:16,base:4.5,boost:5.4,cache:32,tdp:105,single:1970,multi:14500,gaming:85, price:299,year:2022,socket:"AM5",    node:5},
  {id:'g13',name:"Ryzen 5 7600X",    brand:"AMD",   cores:6, threads:12,base:4.7,boost:5.3,cache:32,tdp:105,single:2030,multi:12000,gaming:84, price:249,year:2022,socket:"AM5",    node:5},
  {id:'g14',name:"Ryzen 5 9600X",    brand:"AMD",   cores:6, threads:12,base:3.9,boost:5.4,cache:32,tdp:65, single:2250,multi:13500,gaming:87, price:279,year:2024,socket:"AM5",    node:4},
  {id:'g15',name:"Apple M3",         brand:"Apple", cores:8, threads:8, base:4.0,boost:4.0,cache:8, tdp:22, single:2900,multi:12000,gaming:55, price:0,  year:2023,socket:"SoC",    node:3},
  {id:'g16',name:"Apple M3 Pro",     brand:"Apple", cores:11,threads:11,base:4.0,boost:4.0,cache:18,tdp:30, single:3100,multi:21000,gaming:62, price:0,  year:2023,socket:"SoC",    node:3},
  {id:'g17',name:"Apple M3 Max",     brand:"Apple", cores:16,threads:16,base:4.0,boost:4.0,cache:32,tdp:40, single:3150,multi:38000,gaming:68, price:0,  year:2023,socket:"SoC",    node:3},
  {id:'g18',name:"Apple M4",         brand:"Apple", cores:10,threads:10,base:4.4,boost:4.4,cache:12,tdp:20, single:3850,multi:23000,gaming:65, price:0,  year:2024,socket:"SoC",    node:3},
  // ── Intel 2016–2017 (Skylake / Kaby Lake) ──────────────────────────────────
  {id:'g19', name:"Core i7-6700K",    brand:"Intel", cores:4, threads:8, base:4.0,boost:4.2,cache:8, tdp:91, single:1050,multi:4400, gaming:55, price:350,year:2016,socket:"LGA1151",node:14},
  {id:'g20', name:"Core i5-6600K",    brand:"Intel", cores:4, threads:4, base:3.5,boost:3.9,cache:6, tdp:91, single:1000,multi:3900, gaming:50, price:243,year:2016,socket:"LGA1151",node:14},
  {id:'g21', name:"Core i3-6100",     brand:"Intel", cores:2, threads:4, base:3.7,boost:3.7,cache:3, tdp:51, single:920, multi:2000, gaming:40, price:117,year:2016,socket:"LGA1151",node:14},
  {id:'g22', name:"Core i7-7700K",    brand:"Intel", cores:4, threads:8, base:4.2,boost:4.5,cache:8, tdp:91, single:1130,multi:4800, gaming:60, price:350,year:2017,socket:"LGA1151",node:14},
  {id:'g23', name:"Core i5-7600K",    brand:"Intel", cores:4, threads:4, base:3.8,boost:4.2,cache:6, tdp:91, single:1080,multi:4100, gaming:56, price:243,year:2017,socket:"LGA1151",node:14},
  // ── Intel 2018 (Coffee Lake) ────────────────────────────────────────────────
  {id:'g24', name:"Core i9-9900K",    brand:"Intel", cores:8, threads:16,base:3.6,boost:5.0,cache:16,tdp:95, single:1400,multi:10000,gaming:72, price:488,year:2018,socket:"LGA1151",node:14},
  {id:'g25', name:"Core i7-8700K",    brand:"Intel", cores:6, threads:12,base:3.7,boost:4.7,cache:12,tdp:95, single:1310,multi:8200, gaming:68, price:359,year:2018,socket:"LGA1151",node:14},
  {id:'g26', name:"Core i5-8600K",    brand:"Intel", cores:6, threads:6, base:3.6,boost:4.3,cache:9, tdp:95, single:1270,multi:6800, gaming:65, price:257,year:2018,socket:"LGA1151",node:14},
  {id:'g27', name:"Core i3-8350K",    brand:"Intel", cores:4, threads:4, base:4.0,boost:4.0,cache:8, tdp:91, single:1220,multi:4700, gaming:57, price:173,year:2018,socket:"LGA1151",node:14},
  // ── Intel 2019 (Coffee Lake Refresh) ──────────────────────────────────────
  {id:'g28', name:"Core i9-9900KS",   brand:"Intel", cores:8, threads:16,base:4.0,boost:5.0,cache:16,tdp:127,single:1430,multi:10400,gaming:74, price:513,year:2019,socket:"LGA1151",node:14},
  {id:'g29', name:"Core i7-9700K",    brand:"Intel", cores:8, threads:8, base:3.6,boost:4.9,cache:12,tdp:95, single:1350,multi:9100, gaming:70, price:374,year:2019,socket:"LGA1151",node:14},
  {id:'g30', name:"Core i5-9600K",    brand:"Intel", cores:6, threads:6, base:3.7,boost:4.6,cache:9, tdp:95, single:1290,multi:6900, gaming:66, price:262,year:2019,socket:"LGA1151",node:14},
  // ── Intel 2020 (Comet Lake) ────────────────────────────────────────────────
  {id:'g31', name:"Core i9-10900K",   brand:"Intel", cores:10,threads:20,base:3.7,boost:5.3,cache:20,tdp:125,single:1460,multi:13500,gaming:76, price:488,year:2020,socket:"LGA1200",node:14},
  {id:'g32', name:"Core i7-10700K",   brand:"Intel", cores:8, threads:16,base:3.8,boost:5.1,cache:16,tdp:125,single:1400,multi:11500,gaming:73, price:374,year:2020,socket:"LGA1200",node:14},
  {id:'g33', name:"Core i5-10600K",   brand:"Intel", cores:6, threads:12,base:4.1,boost:4.8,cache:12,tdp:125,single:1350,multi:8000, gaming:70, price:262,year:2020,socket:"LGA1200",node:14},
  // ── Intel 2021 (Rocket Lake / Alder Lake) ─────────────────────────────────
  {id:'g34', name:"Core i9-11900K",   brand:"Intel", cores:8, threads:16,base:3.5,boost:5.2,cache:16,tdp:125,single:1740,multi:11000,gaming:78, price:539,year:2021,socket:"LGA1200",node:14},
  {id:'g35', name:"Core i7-11700K",   brand:"Intel", cores:8, threads:16,base:3.6,boost:5.0,cache:16,tdp:125,single:1700,multi:10500,gaming:76, price:399,year:2021,socket:"LGA1200",node:14},
  {id:'g36', name:"Core i9-12900K",   brand:"Intel", cores:16,threads:24,base:3.2,boost:5.2,cache:30,tdp:125,single:2000,multi:24000,gaming:85, price:589,year:2021,socket:"LGA1700",node:10},
  {id:'g37', name:"Core i7-12700K",   brand:"Intel", cores:12,threads:20,base:3.6,boost:5.0,cache:25,tdp:125,single:1950,multi:19000,gaming:83, price:409,year:2021,socket:"LGA1700",node:10},
  {id:'g38', name:"Core i5-12600K",   brand:"Intel", cores:10,threads:16,base:3.7,boost:4.9,cache:20,tdp:125,single:1900,multi:15000,gaming:80, price:289,year:2021,socket:"LGA1700",node:10},
  // ── Intel 2022 (Raptor Lake) ────────────────────────────────────────────────
  {id:'g39', name:"Core i9-13900K",   brand:"Intel", cores:24,threads:32,base:3.0,boost:5.8,cache:36,tdp:125,single:2200,multi:38000,gaming:93, price:589,year:2022,socket:"LGA1700",node:10},
  {id:'g40', name:"Core i7-13700K",   brand:"Intel", cores:16,threads:24,base:3.4,boost:5.4,cache:30,tdp:125,single:2150,multi:28000,gaming:89, price:409,year:2022,socket:"LGA1700",node:10},
  {id:'g41', name:"Core i5-13600K",   brand:"Intel", cores:14,threads:20,base:3.5,boost:5.1,cache:24,tdp:125,single:2050,multi:22000,gaming:86, price:289,year:2022,socket:"LGA1700",node:10},
  // ── Intel 2024 (Arrow Lake / Lunar Lake) ─────────────────────────────────
  {id:'g42', name:"Core Ultra 9 285K",brand:"Intel", cores:24,threads:24,base:3.2,boost:5.7,cache:36,tdp:125,single:2300,multi:38000,gaming:88, price:589,year:2024,socket:"LGA1851",node:3},
  {id:'g43', name:"Core Ultra 7 265K",brand:"Intel", cores:20,threads:20,base:3.3,boost:5.5,cache:30,tdp:125,single:2200,multi:30000,gaming:85, price:394,year:2024,socket:"LGA1851",node:3},
  {id:'g44', name:"Core Ultra 5 245K",brand:"Intel", cores:14,threads:14,base:3.6,boost:5.2,cache:24,tdp:125,single:2100,multi:21000,gaming:82, price:309,year:2024,socket:"LGA1851",node:3},
  {id:'g45', name:"Core Ultra 9 288V",brand:"Intel", cores:8, threads:8, base:3.7,boost:5.1,cache:24,tdp:17, single:2600,multi:14500,gaming:60, price:0,  year:2024,socket:"SoC",    node:3},
  {id:'g46', name:"Core Ultra 7 268V",brand:"Intel", cores:8, threads:8, base:3.3,boost:4.8,cache:24,tdp:17, single:2500,multi:13500,gaming:58, price:0,  year:2024,socket:"SoC",    node:3},
  // ── AMD 2017 (Summit Ridge / Zen) ─────────────────────────────────────────
  {id:'g47', name:"Ryzen 7 1800X",    brand:"AMD",   cores:8, threads:16,base:3.6,boost:4.0,cache:20,tdp:95, single:870, multi:8200, gaming:45, price:499,year:2017,socket:"AM4",    node:14},
  {id:'g48', name:"Ryzen 7 1700X",    brand:"AMD",   cores:8, threads:16,base:3.4,boost:3.8,cache:20,tdp:95, single:840, multi:7900, gaming:43, price:399,year:2017,socket:"AM4",    node:14},
  {id:'g49', name:"Ryzen 5 1600X",    brand:"AMD",   cores:6, threads:12,base:3.6,boost:4.0,cache:16,tdp:95, single:820, multi:6500, gaming:42, price:249,year:2017,socket:"AM4",    node:14},
  {id:'g50', name:"Ryzen 5 1600",     brand:"AMD",   cores:6, threads:12,base:3.2,boost:3.6,cache:16,tdp:65, single:790, multi:6200, gaming:41, price:219,year:2017,socket:"AM4",    node:14},
  // ── AMD 2018 (Pinnacle Ridge / Zen+) ──────────────────────────────────────
  {id:'g51', name:"Ryzen 7 2700X",    brand:"AMD",   cores:8, threads:16,base:3.7,boost:4.3,cache:20,tdp:105,single:960, multi:8900, gaming:48, price:329,year:2018,socket:"AM4",    node:12},
  {id:'g52', name:"Ryzen 7 2700",     brand:"AMD",   cores:8, threads:16,base:3.2,boost:4.1,cache:20,tdp:65, single:920, multi:8500, gaming:46, price:299,year:2018,socket:"AM4",    node:12},
  {id:'g53', name:"Ryzen 5 2600X",    brand:"AMD",   cores:6, threads:12,base:3.6,boost:4.2,cache:16,tdp:95, single:940, multi:7100, gaming:46, price:229,year:2018,socket:"AM4",    node:12},
  {id:'g54', name:"Ryzen 5 2600",     brand:"AMD",   cores:6, threads:12,base:3.4,boost:3.9,cache:16,tdp:65, single:910, multi:6900, gaming:44, price:199,year:2018,socket:"AM4",    node:12},
  // ── AMD 2019 (Matisse / Zen 2) ────────────────────────────────────────────
  {id:'g55', name:"Ryzen 9 3950X",    brand:"AMD",   cores:16,threads:32,base:3.5,boost:4.7,cache:64,tdp:105,single:1230,multi:22000,gaming:65, price:749,year:2019,socket:"AM4",    node:7},
  {id:'g56', name:"Ryzen 9 3900X",    brand:"AMD",   cores:12,threads:24,base:3.8,boost:4.6,cache:64,tdp:105,single:1200,multi:17500,gaming:62, price:499,year:2019,socket:"AM4",    node:7},
  {id:'g57', name:"Ryzen 7 3800X",    brand:"AMD",   cores:8, threads:16,base:3.9,boost:4.5,cache:32,tdp:105,single:1190,multi:12500,gaming:61, price:399,year:2019,socket:"AM4",    node:7},
  {id:'g58', name:"Ryzen 7 3700X",    brand:"AMD",   cores:8, threads:16,base:3.6,boost:4.4,cache:32,tdp:65, single:1170,multi:12000,gaming:60, price:329,year:2019,socket:"AM4",    node:7},
  {id:'g59', name:"Ryzen 5 3600X",    brand:"AMD",   cores:6, threads:12,base:3.8,boost:4.4,cache:32,tdp:95, single:1150,multi:9500, gaming:59, price:249,year:2019,socket:"AM4",    node:7},
  {id:'g60', name:"Ryzen 5 3600",     brand:"AMD",   cores:6, threads:12,base:3.6,boost:4.2,cache:32,tdp:65, single:1130,multi:9200, gaming:58, price:199,year:2019,socket:"AM4",    node:7},
  // ── AMD 2020–2021 (Vermeer / Zen 3) ──────────────────────────────────────
  {id:'g61', name:"Ryzen 9 5950X",    brand:"AMD",   cores:16,threads:32,base:3.4,boost:4.9,cache:64,tdp:105,single:1690,multi:25000,gaming:75, price:799,year:2020,socket:"AM4",    node:7},
  {id:'g62', name:"Ryzen 9 5900X",    brand:"AMD",   cores:12,threads:24,base:3.7,boost:4.8,cache:64,tdp:105,single:1680,multi:19000,gaming:74, price:549,year:2020,socket:"AM4",    node:7},
  {id:'g63', name:"Ryzen 7 5800X",    brand:"AMD",   cores:8, threads:16,base:3.8,boost:4.7,cache:32,tdp:105,single:1650,multi:13000,gaming:73, price:449,year:2020,socket:"AM4",    node:7},
  {id:'g64', name:"Ryzen 7 5800X3D",  brand:"AMD",   cores:8, threads:16,base:3.4,boost:4.5,cache:96,tdp:105,single:1620,multi:12500,gaming:95, price:449,year:2022,socket:"AM4",    node:7},
  {id:'g65', name:"Ryzen 5 5600X",    brand:"AMD",   cores:6, threads:12,base:3.7,boost:4.6,cache:32,tdp:65, single:1620,multi:10000,gaming:72, price:299,year:2020,socket:"AM4",    node:7},
  {id:'g66', name:"Ryzen 5 5600",     brand:"AMD",   cores:6, threads:12,base:3.5,boost:4.4,cache:32,tdp:65, single:1600,multi:9700, gaming:71, price:199,year:2021,socket:"AM4",    node:7},
  // ── AMD 2023 (Zen 4 X3D) ──────────────────────────────────────────────────
  {id:'g67', name:"Ryzen 9 7950X3D",  brand:"AMD",   cores:16,threads:32,base:4.2,boost:5.7,cache:128,tdp:120,single:2040,multi:40000,gaming:96, price:699,year:2023,socket:"AM5",    node:5},
  {id:'g68', name:"Ryzen 9 7900X3D",  brand:"AMD",   cores:12,threads:24,base:4.4,boost:5.6,cache:128,tdp:120,single:2030,multi:29000,gaming:94, price:449,year:2023,socket:"AM5",    node:5},
  {id:'g69', name:"Ryzen 7 7700",     brand:"AMD",   cores:8, threads:16,base:3.8,boost:5.3,cache:32,tdp:65, single:1930,multi:14000,gaming:83, price:329,year:2022,socket:"AM5",    node:5},
  {id:'g70', name:"Ryzen 5 7600",     brand:"AMD",   cores:6, threads:12,base:3.8,boost:5.1,cache:32,tdp:65, single:1990,multi:11000,gaming:82, price:229,year:2022,socket:"AM5",    node:5},
  // ── AMD 2024–2025 (Granite Ridge / Zen 5) ────────────────────────────────
  {id:'g71', name:"Ryzen 9 9950X3D",  brand:"AMD",   cores:16,threads:32,base:4.3,boost:5.7,cache:128,tdp:120,single:2500,multi:46000,gaming:100,price:699,year:2025,socket:"AM5",    node:4},
  {id:'g72', name:"Ryzen 9 9900X",    brand:"AMD",   cores:12,threads:24,base:4.4,boost:5.6,cache:64,tdp:120,single:2450,multi:33000,gaming:89, price:449,year:2024,socket:"AM5",    node:4},
  {id:'g73', name:"Ryzen 7 9800X3D",  brand:"AMD",   cores:8, threads:16,base:4.7,boost:5.2,cache:96,tdp:120,single:2430,multi:19500,gaming:100,price:479,year:2024,socket:"AM5",    node:4},
  {id:'g74', name:"Ryzen 5 9600",     brand:"AMD",   cores:6, threads:12,base:3.9,boost:5.3,cache:32,tdp:65, single:2200,multi:13000,gaming:85, price:229,year:2024,socket:"AM5",    node:4},
  // ── Apple Silicon 2020–2022 ────────────────────────────────────────────────
  {id:'g75', name:"Apple M1",         brand:"Apple", cores:8, threads:8, base:3.2,boost:3.2,cache:8, tdp:15, single:2350,multi:7700, gaming:45, price:0,  year:2020,socket:"SoC",    node:5},
  {id:'g76', name:"Apple M1 Pro",     brand:"Apple", cores:10,threads:10,base:3.2,boost:3.2,cache:12,tdp:20, single:2380,multi:12700,gaming:50, price:0,  year:2021,socket:"SoC",    node:5},
  {id:'g77', name:"Apple M1 Max",     brand:"Apple", cores:10,threads:10,base:3.2,boost:3.2,cache:24,tdp:30, single:2380,multi:12700,gaming:55, price:0,  year:2021,socket:"SoC",    node:5},
  {id:'g78', name:"Apple M1 Ultra",   brand:"Apple", cores:20,threads:20,base:3.2,boost:3.2,cache:48,tdp:60, single:2380,multi:24000,gaming:60, price:0,  year:2022,socket:"SoC",    node:5},
  {id:'g79', name:"Apple M2",         brand:"Apple", cores:8, threads:8, base:3.5,boost:3.5,cache:8, tdp:20, single:2650,multi:9000, gaming:50, price:0,  year:2022,socket:"SoC",    node:5},
  {id:'g80', name:"Apple M2 Pro",     brand:"Apple", cores:12,threads:12,base:3.5,boost:3.5,cache:16,tdp:30, single:2700,multi:15500,gaming:56, price:0,  year:2023,socket:"SoC",    node:5},
  {id:'g81', name:"Apple M2 Max",     brand:"Apple", cores:12,threads:12,base:3.5,boost:3.5,cache:24,tdp:40, single:2700,multi:15500,gaming:60, price:0,  year:2023,socket:"SoC",    node:5},
  {id:'g82', name:"Apple M2 Ultra",   brand:"Apple", cores:24,threads:24,base:3.5,boost:3.5,cache:48,tdp:90, single:2700,multi:30000,gaming:65, price:0,  year:2023,socket:"SoC",    node:5},
  // ── Apple Silicon 2024–2025 ────────────────────────────────────────────────
  {id:'g83', name:"Apple M4 Pro",     brand:"Apple", cores:14,threads:14,base:4.4,boost:4.4,cache:24,tdp:30, single:4000,multi:27000,gaming:72, price:0,  year:2024,socket:"SoC",    node:3},
  {id:'g84', name:"Apple M4 Max",     brand:"Apple", cores:16,threads:16,base:4.4,boost:4.4,cache:32,tdp:50, single:4050,multi:43000,gaming:78, price:0,  year:2024,socket:"SoC",    node:3},
  {id:'g85', name:"Apple M4 Ultra",   brand:"Apple", cores:32,threads:32,base:4.4,boost:4.4,cache:64,tdp:100,single:4050,multi:80000,gaming:82, price:0,  year:2025,socket:"SoC",    node:3},
  {id:'g86', name:"Apple M3 Ultra",   brand:"Apple", cores:32,threads:32,base:4.0,boost:4.0,cache:64,tdp:90, single:3150,multi:72000,gaming:75, price:0,  year:2024,socket:"SoC",    node:3},
];

// Заполнить глобальную БД если она пустая (первый запуск)
async function seedGlobalDb() {
  const count = await globalCpuDb.count({});
  if (count === 0) {
    for (const cpu of INITIAL_CPUS) {
      await globalCpuDb.insert({ ...cpu, createdAt: new Date() });
    }
    console.log(`✅  Глобальная БД заполнена: ${INITIAL_CPUS.length} процессоров`);
  }
}

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'cpu-compare-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Не авторизован' });
  next();
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Заполните все поля' });
  if (username.length < 3) return res.status(400).json({ error: 'Имя пользователя минимум 3 символа' });
  if (password.length < 4) return res.status(400).json({ error: 'Пароль минимум 4 символа' });
  try {
    const existing = await usersDb.findOne({ username: username.toLowerCase() });
    if (existing) return res.status(400).json({ error: 'Пользователь уже существует' });
    const hash = await bcrypt.hash(password, 10);
    const user = await usersDb.insert({ id: uuidv4(), username: username.toLowerCase(), password: hash, createdAt: new Date() });
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ ok: true, username: user.username });
  } catch (e) { res.status(500).json({ error: 'Ошибка сервера' }); }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Заполните все поля' });
  try {
    const user = await usersDb.findOne({ username: username.toLowerCase() });
    if (!user) return res.status(400).json({ error: 'Неверное имя или пароль' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ error: 'Неверное имя или пароль' });
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ ok: true, username: user.username });
  } catch (e) { res.status(500).json({ error: 'Ошибка сервера' }); }
});

app.post('/api/logout', (req, res) => { req.session.destroy(); res.json({ ok: true }); });

app.get('/api/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  res.json({ user: { id: req.session.userId, username: req.session.username } });
});

// ─── Глобальный каталог (общий для всех, только чтение) ───────────────────────
app.get('/api/catalog', async (req, res) => {
  const cpus = await globalCpuDb.find({}).sort({ brand: 1, name: 1 });
  res.json(cpus);
});

// ─── Личные CPU пользователя ──────────────────────────────────────────────────
app.get('/api/cpus', requireAuth, async (req, res) => {
  const cpus = await userCpuDb.find({ userId: req.session.userId }).sort({ createdAt: -1 });
  res.json(cpus);
});

app.post('/api/cpus', requireAuth, async (req, res) => {
  const { name, brand, cores, threads, base, boost, cache, tdp, single, multi, gaming, price, year, socket, node } = req.body;
  if (!name) return res.status(400).json({ error: 'Введите название' });
  const cpu = await userCpuDb.insert({
    id: uuidv4(),
    userId: req.session.userId,
    name, brand: brand || 'Custom',
    cores: +cores||0, threads: +threads||0,
    base: +base||0, boost: +boost||0,
    cache: +cache||0, tdp: +tdp||0,
    single: +single||0, multi: +multi||0,
    gaming: +gaming||0, price: +price||0,
    year: +year||new Date().getFullYear(),
    socket: socket||'—', node: +node||0,
    createdAt: new Date()
  });
  res.json(cpu);
});

app.delete('/api/cpus/:id', requireAuth, async (req, res) => {
  const removed = await userCpuDb.remove({ id: req.params.id, userId: req.session.userId }, {});
  if (!removed) return res.status(404).json({ error: 'Не найдено' });
  res.json({ ok: true });
});

// ─── Старт ────────────────────────────────────────────────────────────────────
seedGlobalDb().then(() => {
  app.listen(PORT, () => {
    console.log(`\n✅  CPU Compare запущен!`);
    console.log(`🌐  Откройте: http://localhost:${PORT}`);
    console.log(`📦  Глобальная БД: data/cpus_global.db`);
    console.log(`👤  Личные CPU:    data/cpus_user.db\n`);
  });
});

/**
 * Une database/schema.sql + database/seed.sql en release/instalar_hosting.sql sin las líneas
 * CREATE DATABASE / USE. En un hosting (InfinityFree, Aiven, TiDB) la base ya existe con otro nombre
 * y el usuario no tiene permiso para crear bases: se importa este archivo dentro de la base asignada.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const leer = (f) => readFile(new URL(`../database/${f}`, import.meta.url), 'utf8');
const limpiar = (sql) => sql
    .replace(/^CREATE DATABASE[\s\S]*?;\s*$/gim, '')
    .replace(/^USE\s+\w+\s*;\s*$/gim, '');

const salida = `-- Generado por scripts/sql-hosting.mjs: importar dentro de la base de datos del hosting\n`
    + limpiar(await leer('schema.sql')) + '\n' + limpiar(await leer('seed.sql'));
await mkdir(new URL('../release/', import.meta.url), { recursive: true });
await writeFile(new URL('../release/instalar_hosting.sql', import.meta.url), salida);
console.log(`✔ release/instalar_hosting.sql (${(salida.length / 1024).toFixed(0)} KB)`);

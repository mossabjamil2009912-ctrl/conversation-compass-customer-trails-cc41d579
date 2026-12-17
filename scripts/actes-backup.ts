// Offline preparation only: this module is never imported by the application.
export type BackupTable = { name: string; columns: string[]; rows: (string | null)[][] };

export type CsvColumn = { type: string; nullable: boolean; generated?: boolean };

// Cloud CSV exports use semicolons and JSON arrays, not PostgreSQL COPY arrays.
export function parseCsv(name: string, text: string, schema: Record<string, CsvColumn>): BackupTable {
  const records: (string | null)[][] = [];
  let row: (string | null)[] = [], value = "", quoted = false, wasQuoted = false, closed = false;
  const field = () => { row.push(value === "" && !wasQuoted ? null : value); value = ""; wasQuoted = false; closed = false; };
  const record = () => { field(); records.push(row); row = []; };
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else value += c;
    } else if (c === '"' && value === "" && !closed) { quoted = true; wasQuoted = true; }
    else if (c === ";") field();
    else if (c === "\n" || c === "\r") { record(); if (c === "\r" && source[i + 1] === "\n") i++; }
    else { if (closed || c === '"') throw new Error(`Invalid CSV quoting in ${name}`); value += c; }
  }
  if (quoted) throw new Error(`Unclosed CSV quote in ${name}`);
  if (row.length || value !== "" || wasQuoted) record();
  const header = records.shift();
  if (!header?.length || header.some((c) => !c || !/^\w+$/.test(c))) throw new Error(`Invalid CSV header in ${name}`);
  const columns = header.map((c) => c!);
  if (new Set(columns).size !== columns.length || columns.some((c) => !schema[c])) throw new Error(`Unknown CSV columns in ${name}`);
  const indexes = columns.map((column, index) => ({ column, index })).filter(({ column }) => column !== "fts" && !schema[column]?.generated);
  const rows = records.map((values) => {
    if (values.length !== columns.length) throw new Error(`Invalid CSV column count in ${name}`);
    return indexes.map(({ column, index }) => {
      const spec = schema[column];
      if (!spec) throw new Error(`Missing schema for ${name}.${column}`);
      let v = values[index] ?? null;
      if (v === null && !spec.nullable && spec.type === "text") v = "";
      if (v === null) return null;
      if (spec.type === "ARRAY") {
        const array: unknown = JSON.parse(v);
        if (!Array.isArray(array) || array.some((item) => item !== null && typeof item !== "string" && typeof item !== "number")) throw new Error(`Invalid array in ${name}.${column}`);
        return `{${array.map((item) => item === null ? "NULL" : `"${String(item).replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`).join(",")}}`;
      }
      if (spec.type === "jsonb" || spec.type === "json") { JSON.parse(v); return v; }
      if (["numeric", "integer", "bigint", "double precision", "real", "boolean"].includes(spec.type)) return v.trim();
      return v;
    });
  });
  return { name, columns: indexes.map(({ column }) => column), rows };
}

export function decodeCopyValue(value: string): string | null {
  if (value === String.raw`\N`) return null;
  return value.replace(/\\([0-7]{1,3}|x[0-9a-fA-F]{1,2}|.)/gs, (_, escape: string) => {
    if (/^[0-7]/.test(escape)) return String.fromCharCode(parseInt(escape, 8));
    if (escape.startsWith("x")) return String.fromCharCode(parseInt(escape.slice(1), 16));
    const escapes: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" };
    return escapes[escape] ?? escape;
  });
}

export function parseBackup(sql: string): BackupTable[] {
  const tables: BackupTable[] = [];
  for (const match of sql.matchAll(/^COPY public\.(\w+) \((.*?)\) FROM stdin;\n(.*?)^\\\.$/gms)) {
    const name = match[1], columnText = match[2], body = match[3];
    if (name === undefined || columnText === undefined || body === undefined) throw new Error("Invalid COPY block");
    const columns = columnText.split(", ");
    if (columns.some((column) => !/^\w+$/.test(column))) throw new Error("Invalid column name");
    const lines = body === "" ? [] : body.replace(/\n$/, "").split("\n");
    const rows = lines.map((line) => {
      const values = line.split("\t").map(decodeCopyValue);
      if (values.length !== columns.length) throw new Error(`Invalid column count in ${name}`);
      return values;
    });
    tables.push({ name, columns, rows });
  }
  if (!tables.length || new Set(tables.map((table) => table.name)).size !== tables.length) throw new Error("Invalid backup tables");
  return tables;
}

const parents: Record<string, string[]> = {
  assistant_quote_sessions: ["quotes"], assistant_study_requests: ["assistant_quote_sessions"],
  acts_review_reports: ["acts_reviews"], acts_reviews: ["acts_service_requests", "acts_engineers"],
  acts_service_requests: ["customers", "acts_engineers"], catalog_chunks: ["catalogs"],
  catalog_profiles: ["catalogs"], catalogs: ["catalog_categories"], messages: ["customers"],
  orders: ["customers"], quotes: ["customers", "user_team"], report_requests: ["customers"],
  station_noc_metadata: ["monitored_systems"], station_portal_links: ["monitored_systems"],
  station_reports: ["monitored_systems"], station_sms: ["monitored_systems"], support_tickets: ["customers"],
  system_alerts: ["monitored_systems"], system_daily: ["monitored_systems"], system_readings: ["monitored_systems"],
};

export function orderTables(tables: BackupTable[]): BackupTable[] {
  const ordered: BackupTable[] = [], pending = [...tables];
  while (pending.length) {
    const index = pending.findIndex((table) => (parents[table.name] ?? []).every((parent) => !pending.some((item) => item.name === parent)));
    if (index < 0) throw new Error("Circular table dependencies");
    const [table] = pending.splice(index, 1);
    if (table) ordered.push(table);
  }
  return ordered;
}

export function prepareMerge(tables: BackupTable[], assetMap: Record<string, string> = {}) {
  const literal = (value: string | null) => value === null ? "NULL" : `'${value.replaceAll("'", "''")}'`;
  let credentialsOmitted = 0, assetReferencesRewritten = 0;
  const safeValue = (value: string | null) => {
    if (value === null) return null;
    let result = value.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b|\bqc_live_[A-Za-z0-9]+\b/g, () => {
      credentialsOmitted++;
      return "[credential omitted during import]";
    });
    for (const [oldPath, newPath] of Object.entries(assetMap)) {
      if (result.includes(oldPath)) {
        assetReferencesRewritten++;
        result = result.replaceAll(oldPath, newPath);
      }
    }
    return result;
  };
  const ordered = orderTables(tables);
  if (ordered.some((table) => !/^\w+$/.test(table.name))) throw new Error("Invalid table name");
  const statements = [
    "-- User-approved insert-only ACTES data migration. No source DDL or dump commands are executed.",
    "SET LOCAL standard_conforming_strings = on;",
    `LOCK TABLE ${ordered.map((table) => `public.${table.name}`).join(", ")} IN SHARE ROW EXCLUSIVE MODE;`,
    "CREATE TEMP TABLE actes_import_existing (table_name text NOT NULL, row_data jsonb NOT NULL) ON COMMIT DROP;",
  ];
  for (const table of ordered) {
    statements.push(`INSERT INTO actes_import_existing SELECT '${table.name}', to_jsonb(t) FROM public.${table.name} t;`);
  }
  for (const table of ordered) {
    // Access credentials are regenerated by the existing database default, never copied into source.
    const indexes = table.columns.map((column, index) => ({ column, index })).filter(({ column }) => !(table.name === "acts_service_requests" && column === "review_token"));
    if (table.name === "acts_service_requests") credentialsOmitted += table.rows.length;
    for (let offset = 0; offset < table.rows.length; offset += 100) {
      const values = table.rows.slice(offset, offset + 100).map((row) => `(${indexes.map(({ index }) => literal(safeValue(row[index] ?? null))).join(",")})`).join(",\n");
      statements.push(`INSERT INTO public.${table.name} (${indexes.map(({ column }) => column).join(",")}) VALUES\n${values}\nON CONFLICT DO NOTHING;`);
    }
  }
  // Fail and roll back the transaction if any original row was changed or removed by a trigger.
  for (const table of ordered) {
    statements.push(`DO $actes_verify$ BEGIN
      IF EXISTS (SELECT row_data FROM actes_import_existing WHERE table_name = '${table.name}' EXCEPT SELECT to_jsonb(t) FROM public.${table.name} t) THEN
        RAISE EXCEPTION 'Existing records changed in ${table.name}';
      END IF;
    END $actes_verify$;`);
  }
  if (ordered.some((table) => table.name === "system_readings" && table.rows.length)) {
    statements.push(`DO $actes_sequence$ DECLARE seq text; current_value bigint; max_id bigint; BEGIN
      seq := pg_get_serial_sequence('public.system_readings', 'id');
      IF seq IS NOT NULL THEN
        EXECUTE format('SELECT last_value FROM %s', seq) INTO current_value;
        SELECT max(id) INTO max_id FROM public.system_readings;
        IF max_id IS NOT NULL AND max_id >= current_value THEN PERFORM setval(seq::regclass, max_id, true); END IF;
      END IF;
    END $actes_sequence$;`);
  }
  return { sql: statements.join("\n\n") + "\n", credentialsOmitted, assetReferencesRewritten };
}
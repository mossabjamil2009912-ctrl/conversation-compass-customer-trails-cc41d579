import { describe, expect, it } from "vitest";
import { decodeCopyValue, orderTables, parseBackup, parseCsv, prepareMerge } from "../../scripts/actes-backup";

describe("ACTES insert-only backup migration", () => {
  it("counts multiline messages as one record and preserves semicolons and escaped quotes", () => {
    const table = parseCsv("messages", 'id;text\r\n1;"first; line\nsecond ""quoted"" line"\r\n2;""\r\n3;\r\n', { id: { type: "text", nullable: false }, text: { type: "text", nullable: true } });
    expect(table.rows).toEqual([["1", 'first; line\nsecond "quoted" line'], ["2", ""], ["3", null]]);
  });
  it("converts exported JSON arrays and trims only numeric cells", () => {
    const arrayCell = JSON.stringify(["A\\B", 'C"D']).replaceAll('"', '""');
    const table = parseCsv("system_readings", `id;fault_codes;detail\n\t12;"${arrayCell}";"  text  "\n`, { id: { type: "bigint", nullable: false }, fault_codes: { type: "ARRAY", nullable: false }, detail: { type: "text", nullable: false } });
    expect(table.rows[0]).toEqual(["12", '{"A\\\\B","C\\"D"}', "  text  "]);
  });
  it("rejects malformed CSV instead of silently losing data", () => {
    const schema = { id: { type: "text", nullable: false } };
    expect(() => parseCsv("messages", 'id\n"unclosed', schema)).toThrow("Unclosed CSV quote");
    expect(() => parseCsv("messages", "id\n1;2\n", schema)).toThrow("Invalid CSV column count");
    expect(() => parseCsv("messages", "unknown\n1\n", schema)).toThrow("Unknown CSV columns");
  });
  it("adds missing records without updating or deleting matching records", () => {
    const { sql } = prepareMerge([{ name: "catalog_items", columns: ["key", "name"], rows: [["existing", "new name"], ["missing", "added name"]] }]);
    expect(sql).toContain("ON CONFLICT DO NOTHING;");
    expect(sql).not.toMatch(/ON CONFLICT[^;]*DO UPDATE|\bDELETE\s+FROM\b|\bTRUNCATE\b/);
    expect(sql).toContain("EXCEPT SELECT to_jsonb(t) FROM public.catalog_items t");
    expect(sql).toContain("RAISE EXCEPTION 'Existing records changed in catalog_items'");
  });
  it("decodes COPY data without executing the dump's schema commands", () => {
    const tables = parseBackup("DROP TABLE public.customers;\nCOPY public.customers (id, name) FROM stdin;\n1\tO'Reilly\\nYafa\n\\.\n");
    expect(tables[0]?.rows[0]).toEqual(["1", "O'Reilly\nYafa"]);
    expect(prepareMerge(tables).sql).toContain("O''Reilly\nYafa");
    expect(prepareMerge(tables).sql).not.toContain("DROP TABLE");
    expect(decodeCopyValue(String.raw`\N`)).toBeNull();
    expect(decodeCopyValue(String.raw`\\N`)).toBe(String.raw`\N`);
  });
  it("imports parent rows before records referencing them", () => {
    expect(orderTables([
      { name: "quotes", columns: [], rows: [] },
      { name: "customers", columns: [], rows: [] },
      { name: "user_team", columns: [], rows: [] },
    ]).map((table) => table.name)).toEqual(["customers", "user_team", "quotes"]);
  });
  it("does not retain access credentials in migration files", () => {
    const { sql, credentialsOmitted } = prepareMerge([{ name: "acts_service_requests", columns: ["id", "review_token"], rows: [["request", "private-test-token"]] }]);
    expect(sql).not.toContain("private-test-token");
    expect(sql).toContain("INSERT INTO public.acts_service_requests (id)");
    expect(credentialsOmitted).toBe(1);
  });
  it("rewrites only asset references with a transferred equivalent", () => {
    const { sql, assetReferencesRewritten } = prepareMerge([{ name: "catalogs", columns: ["file_path"], rows: [["/old/file.pdf"], ["/private/file.pdf"]] }], { "/old/file.pdf": "/new/file.pdf" });
    expect(sql).toContain("/new/file.pdf");
    expect(sql).not.toContain("/old/file.pdf");
    expect(sql).toContain("/private/file.pdf");
    expect(assetReferencesRewritten).toBe(1);
  });
});
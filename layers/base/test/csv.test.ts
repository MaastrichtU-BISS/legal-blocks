import { describe, expect, it } from "vitest";
import { parseCsv, textColumn } from "../app/sources/csv";

describe("reading a CSV", () => {
  it("reads quoted fields, doubled quotes and line breaks inside quotes", () => {
    const table = parseCsv('text,label\r\n"The tenant, who rents, ""shall"" pay",obligation\n"Two\nlines",permission\n');
    expect(table.columns).toEqual(["text", "label"]);
    expect(table.rows).toEqual([
      { text: 'The tenant, who rents, "shall" pay', label: "obligation" },
      { text: "Two\nlines", label: "permission" },
    ]);
  });

  it("takes the separator the header uses, as European exports use semicolons", () => {
    expect(parseCsv("﻿Text;label\nDe huurder moet betalen;obligation").rows).toEqual([
      { Text: "De huurder moet betalen", label: "obligation" },
    ]);
  });

  it("skips blank lines and finds the text column in any case", () => {
    const table = parseCsv("TEXT\tlabel\n\nshall\ta\n");
    expect(table.rows).toHaveLength(1);
    expect(textColumn(table.columns)).toBe("TEXT");
    expect(textColumn(["body", "label"])).toBeUndefined();
  });
});

import { csvReader, expandTables } from "../app/sources/table-import";

describe("importing a table", () => {
  const file = (content: string) => new File([content], "clauses.csv", { type: "text/csv" });
  const doc = async (content: string) => {
    const read = await csvReader.read(file(content));
    return { name: "clauses", source: "clauses.csv", full_text: read.text, metadata: read.metadata };
  };

  it("makes one document per row from the chosen column, keeping the others", async () => {
    const asked: unknown[] = [];
    const docs = await expandTables(
      [await doc("text,label\nThe tenant shall pay,obligation\nThe buyer may inspect,permission\n"), { name: "memo", source: "memo.txt", full_text: "plain" }],
      async (q) => {
        asked.push(q);
        return q.preset;
      },
    );
    expect(asked).toEqual([
      { file: "clauses", columns: ["text", "label"], preset: "text", sample: { text: "The tenant shall pay", label: "obligation" } },
    ]);
    expect(docs).toEqual([
      { name: "clauses row 1", source: "clauses.csv", full_text: "The tenant shall pay", metadata: { fields: { label: "obligation" } } },
      { name: "clauses row 2", source: "clauses.csv", full_text: "The buyer may inspect", metadata: { fields: { label: "permission" } } },
      { name: "memo", source: "memo.txt", full_text: "plain" },
    ]);
  });

  it("takes the text from whatever column the person chooses", async () => {
    const docs = await expandTables([await doc("id,body,kind\n1,The tenant shall pay,obligation\n2,,permission\n")], async (q) => {
      expect(q.preset).toBe("body");
      return "body";
    });
    expect(docs).toEqual([
      { name: "clauses row 1", source: "clauses.csv", full_text: "The tenant shall pay", metadata: { fields: { id: "1", kind: "obligation" } } },
    ]);
  });

  it("stops when the person cancels", async () => {
    await expect(expandTables([await doc("a,b\nx,y\n")], () => Promise.reject(new Error("cancelled")))).rejects.toThrow("cancelled");
  });
});

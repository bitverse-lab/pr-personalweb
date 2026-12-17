import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// Guard for the one rule the product rests on: every repository query that reads or changes a row
// filters by userId. A static scan, not a database test: it fails when a new query forgets the filter.
// Queries that are unscoped on purpose are listed here with the reason; adding to this list needs one.
const UNSCOPED_OK: Record<string, string> = {
  "site-metric-repository.ts": "site-wide engineering metrics, no owner",
  "article-repository.ts:tagsFor": "child rows of article ids that an owner-scoped query already returned",
  "article-repository.ts:owner": "finds the owner account by email",
  "project-repository.ts:linksFor": "child rows of project ids from an owner-scoped query",
  "project-repository.ts:galleryFor": "child rows of project ids from an owner-scoped query",
  "project-repository.ts:findMedia": "cover ids taken from the owner's own project rows",
  "contact-repository.ts:countByIpSince": "public contact form: one hashed sender across the site",
};

const dir = join(process.cwd(), "src/server/repositories");
const QUERY = /\b(?:db|dbx|ex|tx)\s*\.\s*(?:select|update|delete|query\.\w+\.find\w+)\b/;

test("every repository query filters by userId or is listed with a reason", () => {
  const offenders: string[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith("-repository.ts"))) {
    if (UNSCOPED_OK[file]) continue;
    const lines = readFileSync(join(dir, file), "utf8").split(/\r?\n/);
    // A method is a block that starts at two spaces of indent and ends at the next one.
    let name = "";
    let body: string[] = [];
    const flush = () => {
      const text = body.join("\n");
      if (name && QUERY.test(text) && !/userId|user_id/.test(text) && !UNSCOPED_OK[`${file}:${name}`]) offenders.push(`${file}:${name}`);
    };
    for (const line of lines) {
      const m = /^ {2}(?:async\s+)?(\w+)\s*\(/.exec(line);
      if (m) {
        flush();
        name = m[1];
        body = [];
      }
      body.push(line);
    }
    flush();
  }
  expect(offenders).toEqual([]);
});

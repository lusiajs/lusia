import { describe, expect, test } from "bun:test";
import { formatLusia } from "#language/format/format.ts";
import { loadPrettier, partsFor } from "#cli/format/format-parts.ts";

const parts = partsFor(await loadPrettier(), {});

const FORMATTED = `<Card {...options} title="Hi">
  <CONTENT_PART id="header">
    <h2>Hi</h2>
  </CONTENT_PART>
  <p>Body</p>
</Card>

<COMPONENT {current} title={title} />

<COMPONENT {current}>
  <p>Kids</p>
</COMPONENT>

<PORTAL target="body">
  <div class="popup" use={[focusNow, tooltip("Hi")]} {...rest}>Saved</div>
</PORTAL>

<EACH {rows} as={row} key={row.id} lazy>
  <p>{row.text}</p>
</EACH>

<CONTENT id="footer" />
`;

describe("component features", () => {
  test("keep their layout when formatted", async () => {
    expect(await formatLusia(FORMATTED, parts)).toBe(FORMATTED);
  });

  test("PORTAL is laid out like IF", async () => {
    const portal = await formatLusia('<PORTAL target="body"><div>x</div></PORTAL>\n', parts);
    const branch = await formatLusia("<IF {open}><div>x</div></IF>\n", parts);
    expect(portal.replace('PORTAL target="body"', "IF {open}").replace("PORTAL", "IF")).toBe(
      branch,
    );
  });
});

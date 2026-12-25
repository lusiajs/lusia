import { describe, expect, test } from "bun:test";
import { formatLusia } from "#language/format/format.ts";
import { loadPrettier, partsFor } from "#cli/format/format-parts.ts";

const parts = partsFor(await loadPrettier(), {});

const FORMATTED = `<Card {...options} title="Hi">
  <CONTENT_AT id="header">
    <h2>Hi</h2>
  </CONTENT_AT>
  <p>Body</p>
</Card>

<RENDER {current} title={title} />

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

  test("OPTIONS, class:name and style:name format the same twice", async () => {
    const source = `<OPTIONS lazy={false} ssr={false} embed />
<div class:w-1/2={half} style:--gap={gap} style:color={color}>x</div>
<img src={url}>
<LOADING>
<Spinner />
</LOADING>
<FALLBACK>
<p>Image not found</p>
</FALLBACK>
</img>
`;
    const once = await formatLusia(source, parts);
    expect(await formatLusia(once, parts)).toBe(once);
    expect(once).toContain("<OPTIONS lazy={false} ssr={false} embed />");
    expect(once).toContain("class:w-1/2={half}");
    expect(once).toContain("style:--gap={gap}");
  });

  test("RENDER keeps its children and formats the same twice", async () => {
    const source =
      '<RENDER {current} title="Hi"><p>x</p></RENDER>\n<div><RENDER {current} /></div>\n';
    const once = await formatLusia(source, parts);
    expect(once).toContain("</RENDER>");
    expect(await formatLusia(once, parts)).toBe(once);
  });

  test("PORTAL is laid out like IF", async () => {
    const portal = await formatLusia('<PORTAL target="body"><div>x</div></PORTAL>\n', parts);
    const branch = await formatLusia("<IF {open}><div>x</div></IF>\n", parts);
    expect(portal.replace('PORTAL target="body"', "IF {open}").replace("PORTAL", "IF")).toBe(
      branch,
    );
  });
});
